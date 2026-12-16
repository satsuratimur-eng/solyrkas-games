using System;
using System.Collections;
using System.IO;
using UnityEngine;

namespace RustIsland.Core
{
    /// <summary>
    /// Optional CLI visual QA helper: when launched with `-capture-preview <output.png>`,
    /// waits for terrain, 4K HDRI, reflection probe, trees, and GPU-instanced grass to settle,
    /// reads the full 1080p framebuffer directly via ReadPixels -> EncodeToPNG, and exits cleanly.
    /// </summary>
    public class PreviewScreenshotCapturer : MonoBehaviour
    {
        private IEnumerator Start()
        {
            string[] args = Environment.GetCommandLineArgs();
            string outPath = null;
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], "-capture-preview", StringComparison.OrdinalIgnoreCase))
                {
                    outPath = args[i + 1];
                    break;
                }
            }
            if (string.IsNullOrEmpty(outPath)) yield break;

            // Let all Start() world generators, 4K HDRI reflection probe, and GPU grass initialize cleanly
            yield return new WaitForSeconds(3.0f);
            yield return new WaitForEndOfFrame();

            string dir = Path.GetDirectoryName(outPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

            var tex = new Texture2D(Screen.width, Screen.height, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, Screen.width, Screen.height), 0, 0);
            tex.Apply();
            File.WriteAllBytes(outPath, tex.EncodeToPNG());
            Destroy(tex);

            yield return null;
            Application.Quit();
        }
    }
}
