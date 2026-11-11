package main

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/smithy-go"
)

type item struct {
	data        []byte
	contentType string
}
type fake struct {
	objects         map[string]item
	puts            int
	uncertain, deny bool
	onPut           func()
	afterList       func()
	allowFenced     bool
}

func (f *fake) ListObjectsV2(_ context.Context, _ *s3.ListObjectsV2Input, _ ...func(*s3.Options)) (*s3.ListObjectsV2Output, error) {
	if f.deny {
		return nil, errors.New("denied")
	}
	p := &s3.ListObjectsV2Output{}
	for k, v := range f.objects {
		p.Contents = append(p.Contents, types.Object{Key: aws.String(k), Size: aws.Int64(int64(len(v.data)))})
	}
	if f.afterList != nil {
		f.afterList()
		f.afterList = nil
	}
	return p, nil
}
func (f *fake) GetObject(_ context.Context, in *s3.GetObjectInput, _ ...func(*s3.Options)) (*s3.GetObjectOutput, error) {
	if f.deny {
		return nil, errors.New("denied")
	}
	v, ok := f.objects[aws.ToString(in.Key)]
	if !ok {
		return nil, &smithy.GenericAPIError{Code: "NoSuchKey"}
	}
	return &s3.GetObjectOutput{Body: io.NopCloser(bytes.NewReader(v.data)), ContentType: aws.String(v.contentType)}, nil
}
func (f *fake) PutObject(_ context.Context, in *s3.PutObjectInput, _ ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	f.puts++
	if f.deny {
		return nil, errors.New("denied")
	}
	if (aws.ToString(in.IfNoneMatch) != "*" && !f.allowFenced) || in.ChecksumSHA256 == nil {
		return nil, errors.New("unsafe write")
	}
	if _, ok := f.objects[aws.ToString(in.Key)]; ok {
		return nil, &smithy.GenericAPIError{Code: "PreconditionFailed"}
	}
	b, e := io.ReadAll(in.Body)
	if e != nil {
		return nil, e
	}
	f.objects[aws.ToString(in.Key)] = item{b, aws.ToString(in.ContentType)}
	if f.onPut != nil {
		f.onPut()
	}
	if f.uncertain {
		return nil, errors.New("response lost")
	}
	return &s3.PutObjectOutput{}, nil
}
func fixture() (store, store, plan, *fake, *fake) {
	k := "media/clean/12345678-1234-1234-1234-123456789012"
	b := []byte("verified-media")
	s := &fake{objects: map[string]item{k: {b, "image/webp"}}}
	d := &fake{objects: map[string]item{}}
	p := plan{Version: 1, Source: "source", Destination: "destination", ReferencesSHA: digest([]byte("refs")), Objects: []object{{k, int64(len(b)), digest(b), "image/webp"}}}
	return store{s, "source", "source"}, store{d, "destination", "destination"}, p, s, d
}
func progress(int) error { return nil }
func TestCopyAndVerifyWithoutSourceMutation(t *testing.T) {
	s, d, p, source, destination := fixture()
	ctx := context.Background()
	if err := transfer(ctx, s, d, p, true, progress); err != nil {
		t.Fatal(err)
	}
	if err := transfer(ctx, s, d, p, false, progress); err != nil {
		t.Fatal(err)
	}
	if source.puts != 0 || destination.puts != 1 {
		t.Fatal("wrong write count")
	}
	if err := transfer(ctx, s, d, p, true, progress); err != nil {
		t.Fatal(err)
	}
	if destination.puts != 1 {
		t.Fatal("restart overwrote an object")
	}
}
func TestUncertainWriteResumesOnlyByVerifiedRead(t *testing.T) {
	s, d, p, source, destination := fixture()
	destination.uncertain = true
	if transfer(context.Background(), s, d, p, true, progress) == nil {
		t.Fatal("uncertainty must stop")
	}
	destination.uncertain = false
	if err := transfer(context.Background(), s, d, p, true, progress); err != nil {
		t.Fatal(err)
	}
	if source.puts != 0 || destination.puts != 1 {
		t.Fatal("duplicate or source write")
	}
}
func TestConflictsAndAuthenticationFailBeforeAnyWrite(t *testing.T) {
	for _, mode := range []string{"bytes", "type", "extra", "missing-source", "source-drift", "denied-source", "denied-destination", "missing-destination"} {
		t.Run(mode, func(t *testing.T) {
			s, d, p, source, destination := fixture()
			key := p.Objects[0].Key
			copyObjects := true
			switch mode {
			case "bytes":
				destination.objects[key] = item{bytes.Repeat([]byte("x"), int(p.Objects[0].Size)), "image/webp"}
			case "type":
				destination.objects[key] = item{source.objects[key].data, "text/html"}
			case "extra":
				destination.objects["media/clean/00000000-0000-0000-0000-000000000000"] = item{[]byte("extra"), "image/webp"}
			case "missing-source":
				delete(source.objects, key)
			case "source-drift":
				source.objects[key] = item{[]byte("changed"), "image/webp"}
			case "denied-source":
				source.deny = true
			case "denied-destination":
				destination.deny = true
			case "missing-destination":
				copyObjects = false
			}
			if transfer(context.Background(), s, d, p, copyObjects, progress) == nil {
				t.Fatal("invalid operation accepted")
			}
			if destination.puts != 0 || source.puts != 0 {
				t.Fatal("wrote before validation")
			}
		})
	}
}
func TestSourceChangeDuringCopyPreventsCompletion(t *testing.T) {
	s, d, p, source, destination := fixture()
	destination.onPut = func() { source.objects[p.Objects[0].Key] = item{[]byte("source changed"), "image/webp"} }
	if transfer(context.Background(), s, d, p, true, progress) == nil {
		t.Fatal("changed source accepted")
	}
}
func TestProgressFailureCanResume(t *testing.T) {
	s, d, p, _, destination := fixture()
	if transfer(context.Background(), s, d, p, true, func(int) error { return errors.New("disk full") }) == nil {
		t.Fatal("receipt failure accepted")
	}
	if err := transfer(context.Background(), s, d, p, true, progress); err != nil {
		t.Fatal(err)
	}
	if destination.puts != 1 {
		t.Fatal("duplicate write")
	}
}
func TestPlanIdentitiesKeysAndBounds(t *testing.T) {
	for _, mode := range []string{"source", "destination", "same", "duplicate", "path", "too-large", "hash", "empty", "type"} {
		t.Run(mode, func(t *testing.T) {
			s, d, p, _, destination := fixture()
			switch mode {
			case "source":
				p.Source = "other"
			case "destination":
				p.Destination = "other"
			case "same":
				d.Identity = s.Identity
				p.Destination = s.Identity
			case "duplicate":
				p.Objects = append(p.Objects, p.Objects[0])
			case "path":
				p.Objects[0].Key = "media/../private"
			case "too-large":
				p.Objects[0].Size = maxObject + 1
			case "hash":
				p.Objects[0].Checksum = "bad"
			case "empty":
				p.Objects = nil
			case "type":
				p.Objects[0].ContentType = "x\r\ny"
			}
			if transfer(context.Background(), s, d, p, true, progress) == nil {
				t.Fatal("invalid plan accepted")
			}
			if destination.puts != 0 {
				t.Fatal("unsafe write")
			}
		})
	}
}
func TestMultiChunkBytesArePreserved(t *testing.T) {
	s, d, p, source, _ := fixture()
	source.objects = map[string]item{}
	p.Objects = nil
	for i, suffix := range []string{"000", "001", "002"} {
		key := "media/video/clean/12345678-1234-1234-1234-123456789012/" + suffix
		b := bytes.Repeat([]byte{byte(i)}, maxObject)
		if i == 2 {
			b = b[:113]
		}
		source.objects[key] = item{b, "application/octet-stream"}
		p.Objects = append(p.Objects, object{key, int64(len(b)), digest(b), "application/octet-stream"})
	}
	if err := transfer(context.Background(), s, d, p, true, progress); err != nil {
		t.Fatal(err)
	}
}
func TestPrivateInputsAndExclusiveReceipts(t *testing.T) {
	dir := t.TempDir()
	if err := os.Chmod(dir, 0700); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "receipt.json")
	if err := save(path, map[string]any{"verified": true}); err != nil {
		t.Fatal(err)
	}
	if save(path, map[string]any{"verified": false}) == nil {
		t.Fatal("receipt overwritten")
	}
	var doc map[string]any
	if _, err := privateJSON(path, &doc); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := privateJSON(path, &doc); err == nil {
		t.Fatal("public input accepted")
	}
	link := filepath.Join(dir, "link")
	if err := os.Symlink(path, link); err != nil {
		t.Fatal(err)
	}
	if _, err := privateJSON(link, &doc); err == nil {
		t.Fatal("symlink accepted")
	}
}

func TestFencedCopyChecksFenceBeforeEveryWrite(t *testing.T) {
	s, d, p, source, destination := fixture()
	destination.allowFenced = true
	calls := 0
	gate := func() error { calls++; return errors.New("writer running") }
	if transferWithPolicy(context.Background(), s, d, p, true, progress, false, gate) == nil {
		t.Fatal("missing fence accepted")
	}
	if destination.puts != 0 || source.puts != 0 || calls != 1 {
		t.Fatal("write occurred without fence")
	}
	if err := transferWithPolicy(context.Background(), s, d, p, true, progress, false, func() error { calls++; return nil }); err != nil {
		t.Fatal(err)
	}
	if calls != 2 || destination.puts != 1 || source.puts != 0 {
		t.Fatal("fenced write mismatch")
	}
	t.Setenv("MEDIA_TRANSFER_LOCK_FD", "")
	if verifyFence() == nil {
		t.Fatal("missing inherited deployment lock accepted")
	}
}

func TestMatchingObjectCreatedAfterListGetsReceipt(t *testing.T) {
	s, d, p, source, destination := fixture()
	key := p.Objects[0].Key
	destination.afterList = func() { destination.objects[key] = source.objects[key] }
	receipts := 0
	err := transfer(t.Context(), s, d, p, true, func(n int) error {
		receipts++
		if n != 1 {
			t.Fatalf("receipt index %d", n)
		}
		return nil
	})
	if err != nil || receipts != 1 || destination.puts != 0 {
		t.Fatalf("transfer: %v, receipts: %d, writes: %d", err, receipts, destination.puts)
	}
}
