import Foundation
import CoreGraphics
import CoreImage
import ImageIO
import UniformTypeIdentifiers

// Usage: compose <mask.png> <out.jpg> <preview.png>
// Depth convention: white = near, black = far. Width 768 (half the 1536 key art).
let W = 768, H = 512
let gray = CGColorSpaceCreateDeviceGray()
let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: gray, bitmapInfo: CGImageAlphaInfo.none.rawValue)!
// Top-left origin in normalized units.
ctx.translateBy(x: 0, y: CGFloat(H)); ctx.scaleBy(x: CGFloat(W), y: -CGFloat(H))

// Base: sky/far at the top, the valley floor coming nearer toward the bottom.
let gradient = CGGradient(colorSpace: gray, colorComponents: [0.04, 1, 0.12, 1, 0.30, 1, 0.52, 1] as [CGFloat], locations: [0, 0.30, 0.56, 1], count: 4)!
ctx.drawLinearGradient(gradient, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: 1), options: [])

func fill(_ value: CGFloat, _ points: [(CGFloat, CGFloat)]) {
  ctx.setFillColor(gray: value, alpha: 1)
  ctx.beginPath(); ctx.move(to: CGPoint(x: points[0].0, y: points[0].1))
  for p in points.dropFirst() { ctx.addLine(to: CGPoint(x: p.0, y: p.1)) }
  ctx.closePath(); ctx.fillPath()
}
// Left cliff and forest mass with the statue.
fill(0.42, [(0, 0.22), (0.26, 0.17), (0.40, 0.26), (0.43, 0.52), (0.37, 0.74), (0.33, 1), (0, 1)])
fill(0.36, [(0.27, 0.11), (0.33, 0.08), (0.40, 0.14), (0.39, 0.36), (0.28, 0.36)])
// Bottom-left foreground leaves.
fill(0.84, [(0, 0.64), (0.10, 0.68), (0.22, 0.80), (0.32, 0.92), (0.36, 1), (0, 1)])
// Top-left overhanging branch.
fill(0.78, [(0, 0), (0.50, 0), (0.44, 0.06), (0.30, 0.11), (0.14, 0.16), (0, 0.20)])
// Rocks and ledge under the archer.
fill(0.74, [(0.46, 0.84), (0.53, 0.77), (0.64, 0.76), (0.72, 0.84), (0.74, 1), (0.45, 1)])
fill(0.68, [(0.62, 0.72), (0.74, 0.70), (0.80, 0.80), (0.76, 0.96), (0.66, 0.92)])

// The bowstring crosses the gap between the upper limb and the hair: keep that
// gap at the subject's depth so the string never kinks at the mask edge.
fill(0.95, [(0.67, 0), (0.80, 0), (0.79, 0.33), (0.68, 0.33)])
// The lower string crosses the gap between bow and torso: same treatment.
fill(0.95, [(0.67, 0.38), (0.82, 0.38), (0.82, 0.68), (0.70, 0.68)])

let background = CIImage(cgImage: ctx.makeImage()!)
let softBackground = background.clampedToExtent().applyingGaussianBlur(sigma: 10).cropped(to: background.extent)

// Subject from the Vision foreground mask, dilated so any stretch lands in
// the background rather than on the character's edge.
let maskURL = URL(fileURLWithPath: CommandLine.arguments[1])
let mask = CIImage(contentsOf: maskURL)!
let scaled = mask.transformed(by: CGAffineTransform(scaleX: CGFloat(W) / mask.extent.width, y: CGFloat(H) / mask.extent.height))
// Closing (dilate 20, erode 13) fills the gaps between bow, string and body so
// thin structures there move with the subject; the net 7 px dilation and a
// wide soft edge put any stretch in the dark background, not on hair.
let dilated = scaled.clampedToExtent()
  .applyingFilter("CIMorphologyMaximum", parameters: ["inputRadius": 20])
  .applyingFilter("CIMorphologyMinimum", parameters: ["inputRadius": 13])
  .applyingGaussianBlur(sigma: 5).cropped(to: background.extent)
let near = dilated.applyingFilter("CIColorMatrix", parameters: [
  "inputRVector": CIVector(x: 0.97, y: 0, z: 0, w: 0),
  "inputGVector": CIVector(x: 0.97, y: 0, z: 0, w: 0),
  "inputBVector": CIVector(x: 0.97, y: 0, z: 0, w: 0),
])
let depth = near.applyingFilter("CIMaximumCompositing", parameters: [kCIInputBackgroundImageKey: softBackground])
  .cropped(to: background.extent)

let context = CIContext()
let out = URL(fileURLWithPath: CommandLine.arguments[2])
let cg = context.createCGImage(depth, from: depth.extent, format: .L8, colorSpace: gray)!
let dest = CGImageDestinationCreateWithURL(out as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, cg, [kCGImageDestinationLossyCompressionQuality: 0.72] as CFDictionary)
CGImageDestinationFinalize(dest)
try context.writePNGRepresentation(of: depth, to: URL(fileURLWithPath: CommandLine.arguments[3]), format: .L8, colorSpace: gray)
print("ok")
