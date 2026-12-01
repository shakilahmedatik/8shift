import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct SheetJob: Decodable {
  let input: String
  let output: String
}

func renderContactSheet(images: [CGImage], outputPath: String) -> Bool {
  guard !images.isEmpty else { return false }
  let panelWidth = 320
  let panelHeight = 240
  let totalWidth = panelWidth * images.count
  let colorSpace = CGColorSpaceCreateDeviceRGB()

  guard
    let ctx = CGContext(
      data: nil,
      width: totalWidth,
      height: panelHeight,
      bitsPerComponent: 8,
      bytesPerRow: 0,
      space: colorSpace,
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )
  else {
    return false
  }

  ctx.setFillColor(red: 0.04, green: 0.04, blue: 0.06, alpha: 1.0)
  ctx.fill(CGRect(x: 0, y: 0, width: totalWidth, height: panelHeight))

  for (idx, img) in images.enumerated() {
    let w = CGFloat(img.width)
    let h = CGFloat(img.height)
    guard w > 0, h > 0 else { continue }
    let scale = min(CGFloat(panelWidth) / w, CGFloat(panelHeight) / h)
    let drawW = w * scale
    let drawH = h * scale
    let x = CGFloat(idx * panelWidth) + (CGFloat(panelWidth) - drawW) / 2.0
    let y = (CGFloat(panelHeight) - drawH) / 2.0
    ctx.draw(img, in: CGRect(x: x, y: y, width: drawW, height: drawH))
  }

  guard let combined = ctx.makeImage() else { return false }
  let outURL = URL(fileURLWithPath: outputPath)
  try? FileManager.default.createDirectory(
    at: outURL.deletingLastPathComponent(),
    withIntermediateDirectories: true
  )

  guard
    let dest = CGImageDestinationCreateWithURL(
      outURL as CFURL,
      UTType.jpeg.identifier as CFString,
      1,
      nil
    )
  else {
    return false
  }

  let props: [CFString: Any] = [kCGImageDestinationLossyCompressionQuality: 0.82]
  CGImageDestinationAddImage(dest, combined, props as CFDictionary)
  return CGImageDestinationFinalize(dest)
}

func extractImageFrames(url: URL) -> [CGImage] {
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else {
    return []
  }
  let count = CGImageSourceGetCount(source)
  guard count > 0 else { return [] }
  let indices: [Int] =
    count == 1
    ? [0]
    : Array(
      Set([
        max(0, Int(Double(count - 1) * 0.15)),
        max(0, Int(Double(count - 1) * 0.50)),
        max(0, Int(Double(count - 1) * 0.85)),
      ])
    ).sorted()

  return indices.compactMap { CGImageSourceCreateImageAtIndex(source, $0, nil) }
}

func extractVideoFrames(url: URL) async -> [CGImage] {
  let asset = AVURLAsset(url: url)
  guard let duration = try? await asset.load(.duration) else {
    return []
  }
  let totalSec = CMTimeGetSeconds(duration)
  guard totalSec.isFinite, totalSec > 0 else { return [] }

  let generator = AVAssetImageGenerator(asset: asset)
  generator.appliesPreferredTrackTransform = true
  generator.maximumSize = CGSize(width: 480, height: 480)
  generator.requestedTimeToleranceBefore = CMTime(seconds: 0.25, preferredTimescale: 600)
  generator.requestedTimeToleranceAfter = CMTime(seconds: 0.25, preferredTimescale: 600)

  let fractions = [0.15, 0.50, 0.85]
  var frames: [CGImage] = []
  for frac in fractions {
    let time = CMTime(seconds: totalSec * frac, preferredTimescale: 600)
    if let (img, _) = try? await generator.image(at: time) {
      frames.append(img)
    }
  }
  return frames
}

func main() async {
  let args = CommandLine.arguments
  guard args.count >= 2 else {
    fputs("Usage: swift extract-frames.swift <jobs.json>\n", stderr)
    exit(1)
  }

  let jobsPath = args[1]
  guard
    let data = FileManager.default.contents(atPath: jobsPath),
    let jobs = try? JSONDecoder().decode([SheetJob].self, from: data)
  else {
    fputs("Failed to read jobs JSON at \(jobsPath)\n", stderr)
    exit(1)
  }

  var ok = 0
  var failed = 0

  for job in jobs {
    if FileManager.default.fileExists(atPath: job.output) {
      ok += 1
      continue
    }

    let url = URL(fileURLWithPath: job.input)
    let ext = url.pathExtension.lowercased()
    let frames: [CGImage]
    if ext == "mp4" || ext == "mov" {
      frames = await extractVideoFrames(url: url)
    } else {
      frames = extractImageFrames(url: url)
    }

    if renderContactSheet(images: frames, outputPath: job.output) {
      ok += 1
    } else {
      failed += 1
      fputs("Failed contact sheet for: \(job.input)\n", stderr)
    }
  }

  print("Contact sheets complete: ok=\(ok), failed=\(failed)")
}

let sem = DispatchSemaphore(value: 0)
Task {
  await main()
  sem.signal()
}
sem.wait()
