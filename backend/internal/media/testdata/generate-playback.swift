// MEDIA211 playback fixture: 8 s H.264 High + silent AAC, moov written after
// mdat (no fast start), like typical phone recordings. Synthetic frames only.
// Usage: swift generate-playback.swift playback-h264-aac.mp4
import AVFoundation
import CoreVideo
let out = URL(fileURLWithPath: CommandLine.arguments[1])
try? FileManager.default.removeItem(at: out)
let w = 640, h = 360, fps: Int32 = 15, frames = 120
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4)
let video = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 300_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 15]])
video.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
let rate = 44100.0
var layout = AudioChannelLayout(); layout.mChannelLayoutTag = kAudioChannelLayoutTag_Stereo
let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: rate, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 64000, AVChannelLayoutKey: Data(bytes: &layout, count: MemoryLayout<AudioChannelLayout>.size)])
audio.expectsMediaDataInRealTime = false
writer.add(video); writer.add(audio)
writer.shouldOptimizeForNetworkUse = false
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
      let inBar = x >= bar && x < bar + 32
      p[0] = inBar ? 0x8a : UInt8((x + i) & 0x3f); p[1] = inBar ? 0xc7 : 0x24; p[2] = inBar ? 0xe7 : UInt8((y + i) & 0x3f); p[3] = 0xff
    } }
    CVPixelBufferUnlockBaseAddress(buf, [])
    adaptor.append(buf, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: fps))
  }
}
let block = 4410, blocks = Int(rate * 8) / block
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
