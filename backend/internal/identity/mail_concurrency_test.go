package identity

import (
	"fmt"
	"net"
	"net/textproto"
	"strings"
	"sync"
	"testing"
)

// Worker lanes send mail side by side (card #320). Each Send must use its own
// SMTP session, so no recipient's message can cross into another session.
func TestSMTPConcurrentSendsUseSeparateSessions(t *testing.T) {
	listener, err := (&net.ListenConfig{}).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if closeErr := listener.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	})
	var mu sync.Mutex
	sessions := map[string]string{} // recipient -> DATA that arrived in the same session
	go func() {
		for {
			conn, acceptErr := listener.Accept()
			if acceptErr != nil {
				return
			}
			go fakeSMTPSession(conn, func(rcpt, data string) {
				mu.Lock()
				sessions[rcpt] = data
				mu.Unlock()
			})
		}
	}()
	address, ok := listener.Addr().(*net.TCPAddr)
	if !ok {
		t.Fatal("listener address")
	}
	sender, err := NewSMTP(Config{SMTPHost: "127.0.0.1", SMTPPort: address.Port, SMTPFrom: "notifications@example.test", SMTPPlaintext: true})
	if err != nil {
		t.Fatal(err)
	}
	const count = 8
	var sends sync.WaitGroup
	for i := range count {
		sends.Go(func() {
			to := fmt.Sprintf("person%d@example.test", i)
			if sendErr := sender.Send(t.Context(), Message{To: to, Subject: "Sign-in code", Body: "Code for " + to}); sendErr != nil {
				t.Error("send", i, sendErr)
			}
		})
	}
	sends.Wait()
	mu.Lock()
	defer mu.Unlock()
	if len(sessions) != count {
		t.Fatal("sessions", len(sessions))
	}
	for rcpt, data := range sessions {
		if !strings.Contains(data, "To: <"+rcpt+">") {
			t.Error("message crossed sessions for", rcpt)
		}
	}
}

func fakeSMTPSession(conn net.Conn, deliver func(rcpt, data string)) {
	text := textproto.NewConn(conn)
	defer text.Close() //nolint:errcheck // the fake server has no one to report a close error to

	reply := func(line string) bool { return text.PrintfLine("%s", line) == nil }
	if !reply("220 fake ready") {
		return
	}
	var rcpt string
	for {
		line, err := text.ReadLine()
		if err != nil {
			return
		}
		command := strings.ToUpper(line)
		switch {
		case strings.HasPrefix(command, "EHLO"), strings.HasPrefix(command, "HELO"):
			reply("250 fake")
		case strings.HasPrefix(command, "RCPT TO:"):
			rcpt = strings.Trim(line[len("RCPT TO:"):], "<> ")
			reply("250 ok")
		case command == "DATA":
			reply("354 go on")
			lines, readErr := text.ReadDotLines()
			if readErr != nil {
				return
			}
			deliver(rcpt, strings.Join(lines, "\n"))
			reply("250 queued")
		case command == "QUIT":
			reply("221 bye")
			return
		default: // MAIL FROM, RSET, NOOP
			reply("250 ok")
		}
	}
}
