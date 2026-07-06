# typed: false
# frozen_string_literal: true

# Source-of-truth Homebrew formula for trackr. scripts/release.sh seeds this
# into alroniks/homebrew-apps (Formula/trackr.rb) on first publish and
# rewrites the url + sha256 on every release.
class Trackr < Formula
  desc "Local-first CLI for tracking your own social media stats"
  homepage "https://github.com/alroniks/trackr"
  url "https://github.com/alroniks/trackr/releases/download/v0.1.0/trackr-0.1.0.tgz"
  sha256 "0000000000000000000000000000000000000000000000000000000000000"
  license "MIT"

  depends_on "node"

  def install
    system "npm", "install", *Language::Node.std_npm_install_args(libexec)
    bin.install_symlink Dir["#{libexec}/bin/*"]
  end

  def caveats
    <<~EOS
      Some extractors (X/Twitter, Instagram, Threads, Medium, Substack,
      Patreon) are browser-driven and need Playwright's Chromium and Firefox
      builds, which this formula does not download automatically. Fetch them
      once with:

        #{libexec}/lib/node_modules/trackr/node_modules/.bin/playwright install chromium firefox
    EOS
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/trackr --version")
  end
end
