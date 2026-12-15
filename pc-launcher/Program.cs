using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace RustIsland3DPC
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string appDir = Path.Combine(baseDir, "app");
            if (!Directory.Exists(appDir) || !File.Exists(Path.Combine(appDir, "index.html")))
            {
                MessageBox.Show(
                    "Не найдена папка игры 'app\\index.html'.\nУбедитесь, что вы запускаете RustIsland3D.exe из распакованной папки RustIsland3D-PC.",
                    "Rust Island 3D — PC Edition",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            bool headlessSelfTest = false;
            foreach (string a in args)
            {
                if (string.Equals(a, "--selftest", StringComparison.OrdinalIgnoreCase))
                    headlessSelfTest = true;
            }

            LocalAssetServer server = null;
            try
            {
                server = new LocalAssetServer(appDir);
                server.Start();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Не удалось запустить локальный игровой сервер:\n" + ex.Message,
                    "Rust Island 3D — PC Edition",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            try
            {
                if (headlessSelfTest)
                {
                    using (WebClient wc = new WebClient())
                    {
                        string html = wc.DownloadString(server.BaseUrl + "index.html");
                        string three = wc.DownloadString(server.BaseUrl + "vendor/three/three.module.js");
                        Console.WriteLine("SELFTEST_OK PORT=" + server.Port + " HTML=" + html.Length + " THREE=" + three.Length);
                    }
                    return;
                }

                using (GameForm form = new GameForm(server.BaseUrl + "index.html?pc=1"))
                {
                    Application.Run(form);
                }
            }
            finally
            {
                server.Stop();
            }
        }
    }

    sealed class GameForm : Form
    {
        private readonly string _url;
        private WebView2 _webView;
        private bool _isFullscreen = true;
        private Rectangle _windowedBounds = new Rectangle(100, 60, 1440, 860);

        public GameForm(string url)
        {
            _url = url;
            Text = "Rust Island 3D — PC Edition (v22.0 Ultra)";
            BackColor = Color.FromArgb(12, 14, 17);
            KeyPreview = true;

            try
            {
                Icon exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (exeIcon != null) Icon = exeIcon;
            }
            catch { }

            ApplyFullscreen(true);

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(12, 14, 17)
            };
            Controls.Add(_webView);

            Load += OnFormLoad;
            KeyDown += OnFormKeyDown;
        }

        private async void OnFormLoad(object sender, EventArgs e)
        {
            try
            {
                string userDataDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "RustIsland3D_PC",
                    "Profile"
                );
                Directory.CreateDirectory(userDataDir);

                var options = new CoreWebView2EnvironmentOptions(
                    "--enable-webgl --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required --disable-features=msEdgeMouseGesture"
                );
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userDataDir, options);
                await _webView.EnsureCoreWebView2Async(env);

                CoreWebView2 core = _webView.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.AreDevToolsEnabled = false;

                core.PermissionRequested += (s, args) =>
                {
                    args.State = CoreWebView2PermissionState.Allow;
                };

                core.NewWindowRequested += (s, args) =>
                {
                    args.Handled = true;
                    if (!string.IsNullOrEmpty(args.Uri) && args.Uri.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                    {
                        try { Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true }); } catch { }
                    }
                };

                core.ContainsFullScreenElementChanged += (s, args) =>
                {
                    if (core.ContainsFullScreenElement && !_isFullscreen)
                        ApplyFullscreen(true);
                };

                core.WindowCloseRequested += (s, args) =>
                {
                    Close();
                };

                _webView.KeyDown += OnFormKeyDown;
                core.Navigate(_url);
            }
            catch (Exception ex)
            {
                // Fallback to Edge App mode if WebView2 runtime is missing on another machine
                try
                {
                    string edgePath = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
                    if (File.Exists(edgePath))
                    {
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = edgePath,
                            Arguments = "--app=\"" + _url + "\" --start-fullscreen --enable-webgl --ignore-gpu-blocklist",
                            UseShellExecute = false
                        });
                        Hide();
                        return;
                    }
                }
                catch { }

                MessageBox.Show(
                    "Для запуска требуется Microsoft Edge WebView2 Runtime.\nОшибка: " + ex.Message,
                    "Rust Island 3D — PC Edition",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
        }

        private void OnFormKeyDown(object sender, KeyEventArgs e)
        {
            if (e.KeyCode == Keys.F11 || (e.Alt && e.KeyCode == Keys.Enter))
            {
                ApplyFullscreen(!_isFullscreen);
                e.Handled = true;
                e.SuppressKeyPress = true;
            }
        }

        private void ApplyFullscreen(bool fullscreen)
        {
            _isFullscreen = fullscreen;
            if (fullscreen)
            {
                if (WindowState == FormWindowState.Normal && Bounds.Width >= 400 && Bounds.Height >= 300)
                    _windowedBounds = Bounds;
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Normal;
                Bounds = Screen.FromControl(this).Bounds;
                WindowState = FormWindowState.Maximized;
            }
            else
            {
                WindowState = FormWindowState.Normal;
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = _windowedBounds;
            }
        }
    }

    sealed class LocalAssetServer
    {
        private readonly string _rootDir;
        private HttpListener _listener;
        private CancellationTokenSource _cts;
        private Thread _worker;

        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".htm",  "text/html; charset=utf-8" },
            { ".js",   "application/javascript; charset=utf-8" },
            { ".mjs",  "application/javascript; charset=utf-8" },
            { ".css",  "text/css; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".svg",  "image/svg+xml" },
            { ".png",  "image/png" },
            { ".jpg",  "image/jpeg" },
            { ".jpeg", "image/jpeg" },
            { ".webp", "image/webp" },
            { ".ico",  "image/x-icon" },
            { ".glb",  "model/gltf-binary" },
            { ".gltf", "model/gltf+json" },
            { ".bin",  "application/octet-stream" },
            { ".wasm", "application/wasm" },
            { ".mp3",  "audio/mpeg" },
            { ".wav",  "audio/wav" },
            { ".ogg",  "audio/ogg" }
        };

        public int Port { get; private set; }
        public string BaseUrl { get; private set; }

        public LocalAssetServer(string rootDir)
        {
            _rootDir = Path.GetFullPath(rootDir);
        }

        public void Start()
        {
            Port = FindFreePort();
            BaseUrl = "http://127.0.0.1:" + Port + "/";
            _listener = new HttpListener();
            _listener.Prefixes.Add(BaseUrl);
            _listener.Start();

            _cts = new CancellationTokenSource();
            _worker = new Thread(ListenLoop) { IsBackground = true, Name = "RustAssetServer" };
            _worker.Start();
        }

        public void Stop()
        {
            try { if (_cts != null) _cts.Cancel(); } catch { }
            try { if (_listener != null && _listener.IsListening) _listener.Stop(); } catch { }
            try { if (_listener != null) _listener.Close(); } catch { }
        }

        private static int FindFreePort()
        {
            TcpListener tl = new TcpListener(IPAddress.Loopback, 0);
            tl.Start();
            int port = ((IPEndPoint)tl.LocalEndpoint).Port;
            tl.Stop();
            return port;
        }

        private void ListenLoop()
        {
            while (_cts != null && !_cts.IsCancellationRequested)
            {
                try
                {
                    HttpListenerContext ctx = _listener.GetContext();
                    ThreadPool.QueueUserWorkItem(_ => HandleRequest(ctx));
                }
                catch
                {
                    if (_cts == null || _cts.IsCancellationRequested) break;
                }
            }
        }

        private void HandleRequest(HttpListenerContext ctx)
        {
            try
            {
                string rawPath = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath);
                if (string.IsNullOrEmpty(rawPath) || rawPath == "/")
                    rawPath = "/index.html";

                string relPath = rawPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string fullPath = Path.GetFullPath(Path.Combine(_rootDir, relPath));

                if (!fullPath.StartsWith(_rootDir, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                {
                    ctx.Response.StatusCode = 404;
                    byte[] msg = Encoding.UTF8.GetBytes("Not found: " + rawPath);
                    ctx.Response.OutputStream.Write(msg, 0, msg.Length);
                    ctx.Response.Close();
                    return;
                }

                string ext = Path.GetExtension(fullPath);
                string mime;
                if (!MimeTypes.TryGetValue(ext, out mime))
                    mime = "application/octet-stream";

                byte[] data = File.ReadAllBytes(fullPath);
                ctx.Response.StatusCode = 200;
                ctx.Response.ContentType = mime;
                ctx.Response.ContentLength64 = data.Length;
                ctx.Response.AddHeader("Cache-Control", "no-cache");
                ctx.Response.OutputStream.Write(data, 0, data.Length);
                ctx.Response.Close();
            }
            catch
            {
                try { ctx.Response.Close(); } catch { }
            }
        }
    }
}
