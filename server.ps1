param(
  [int]$Port = 8080,
  [string]$Root = $PSScriptRoot
)

$ErrorActionPreference = 'Stop'

if (-not $Root) {
  $Root = (Get-Location).Path
}
$RootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)
$RootWithSep = $RootFull + [System.IO.Path]::DirectorySeparatorChar

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.ico'         = 'image/x-icon'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "SSC Smart Revision Tracker running at $prefix"
Write-Host "Serving: $RootFull"
Write-Host "Press Ctrl+C to stop."

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response

    try {
      $relPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath).TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($relPath)) {
        $relPath = 'index.html'
      }

      $candidatePath = [System.IO.Path]::GetFullPath((Join-Path $RootFull $relPath))
      $isInside = $candidatePath.Equals($RootFull, [System.StringComparison]::OrdinalIgnoreCase) -or
                  $candidatePath.StartsWith($RootWithSep, [System.StringComparison]::OrdinalIgnoreCase)
      if (-not $isInside) {
        $response.StatusCode = 403
        $response.Close()
        continue
      }

      if ((Test-Path $candidatePath -PathType Container)) {
        $candidatePath = Join-Path $candidatePath 'index.html'
      }

      if (-not (Test-Path $candidatePath -PathType Leaf)) {
        $response.StatusCode = 404
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
        $response.ContentType = 'text/plain; charset=utf-8'
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
        $response.Close()
        continue
      }

      $ext = [System.IO.Path]::GetExtension($candidatePath).ToLowerInvariant()
      $contentType = $mimeTypes[$ext]
      if (-not $contentType) {
        $contentType = 'application/octet-stream'
      }

      $fileBytes = [System.IO.File]::ReadAllBytes($candidatePath)
      $response.StatusCode = 200
      $response.ContentType = $contentType
      $response.ContentLength64 = $fileBytes.Length
      $response.Headers.Add('Cache-Control', 'no-cache')
      $response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
      $response.Close()
    }
    catch {
      try {
        $response.StatusCode = 500
        $response.Close()
      } catch {}
    }
  }
}
finally {
  $listener.Stop()
  $listener.Close()
}
