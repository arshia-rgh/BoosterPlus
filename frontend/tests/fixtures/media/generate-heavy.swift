// MEDIA211 heavy staff-upload fixture: 1920x1080 coded, 90° rotation (displayed
// 1080x1920), H.264 + silent AAC, moov after
// mdat, ~7 Mbit/s (a phone-like recording). Usage: swift generate-heavy.swift out.mp4 7000000

import AVFoundation
import CoreVideo
let out = URL(fileURLWithPath: CommandLine.arguments[1])
try? FileManager.default.removeItem(at: out)
let a = CommandLine.arguments
let w = 1920, h = 1080, fps: Int32 = 30, frames = 133
let bitrate = Int(a[2])!
var seed: UInt32 = 12345
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4)
let video = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: bitrate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 30]])
video.expectsMediaDataInRealTime = false
// Encoded landscape and displayed portrait via a 90° matrix, like iPhone recordings.
video.transform = CGAffineTransform(rotationAngle: .pi / 2)
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
let rate = 44100.0
var layout = AudioChannelLayout(); layout.mChannelLayoutTag = kAudioChannelLayoutTag_Stereo
let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: rate, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 64000, AVChannelLayoutKey: Data(bytes: &layout, count: MemoryLayout<AudioChannelLayout>.size)])
audio.expectsMediaDataInRealTime = false
writer.add(video); writer.add(audio)
writer.shouldOptimizeForNetworkUse = false // moov after mdat, like the owner file
writer.metadata = []
writer.startWriting(); writer.startSession(atSourceTime: .zero)
var format: CMAudioFormatDescription?
var asbd = AudioStreamBasicDescription(mSampleRate: rate, mFormatID: kAudioFormatLinearPCM, mFormatFlags: kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked, mBytesPerPacket: 4, mFramesPerPacket: 1, mBytesPerFrame: 4, mChannelsPerFrame: 2, mBitsPerChannel: 16, mReserved: 0)
CMAudioFormatDescriptionCreate(allocator: nil, asbd: &asbd, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &format)
// AVAssetWriter interleaves inputs, so each one is fed from its own queue.
let group = DispatchGroup()
var frame = 0
group.enter()
video.requestMediaDataWhenReady(on: DispatchQueue(label: "video")) {
  while video.isReadyForMoreMediaData {
    if frame >= frames { video.markAsFinished(); group.leave(); return }
    let i = frame; frame += 1
    var pb: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
    let buf = pb!
    CVPixelBufferLockBaseAddress(buf, [])
    let base = CVPixelBufferGetBaseAddress(buf)!.assumingMemoryBound(to: UInt8.self)
    let stride = CVPixelBufferGetBytesPerRow(buf)
    let bar = (i * (w - 32)) / frames
    for y in 0..<h { for x in 0..<w {
      let p = base + y * stride + x * 4
      seed = seed &* 1664525 &+ 1013904223
      let n = UInt8(truncatingIfNeeded: (seed >> 29) &+ UInt32((x + y + i * 4) & 0x7f))
      let inBar = x >= bar && x < bar + 32
      p[0] = inBar ? 0x8a : n; p[1] = inBar ? 0xc7 : n &+ 40; p[2] = inBar ? 0xe7 : n; p[3] = 0xff
    } }
    CVPixelBufferUnlockBaseAddress(buf, [])
    adaptor.append(buf, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: fps))
  }
}
let block = 4410, blocks = Int(rate * 4.44) / block
var packet = 0
group.enter()
audio.requestMediaDataWhenReady(on: DispatchQueue(label: "audio")) {
  while audio.isReadyForMoreMediaData {
    if packet >= blocks { audio.markAsFinished(); group.leave(); return }
    let n = packet; packet += 1
    var data: CMBlockBuffer?
    CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: block * 4, blockAllocator: nil, customBlockSource: nil, offsetToData: 0, dataLength: block * 4, flags: kCMBlockBufferAssureMemoryNowFlag, blockBufferOut: &data)
    CMBlockBufferFillDataBytes(with: 0, blockBuffer: data!, offsetIntoDestination: 0, dataLength: block * 4)
    var sample: CMSampleBuffer?
    CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: data!, formatDescription: format!, sampleCount: block, presentationTimeStamp: CMTime(value: CMTimeValue(n * block), timescale: CMTimeScale(rate)), packetDescriptions: nil, sampleBufferOut: &sample)
    audio.append(sample!)
  }
}
group.wait()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
print(writer.status.rawValue, writer.error as Any)
