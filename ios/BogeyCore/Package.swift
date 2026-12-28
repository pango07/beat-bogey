// swift-tools-version: 5.10
import PackageDescription

// The golf: distances, slopes, hazards, which hole you're on, scores. No screens and no Apple-only code,
// so `swift test` runs it anywhere. It's public/core/ from the web app in Swift, checked against the same numbers.
let package = Package(
    name: "BogeyCore",
    platforms: [.iOS(.v18), .macOS(.v14)],
    products: [.library(name: "BogeyCore", targets: ["BogeyCore"])],
    targets: [
        .target(name: "BogeyCore"),
        .testTarget(name: "BogeyCoreTests", dependencies: ["BogeyCore"], resources: [.copy("Golden")]),
    ]
)
