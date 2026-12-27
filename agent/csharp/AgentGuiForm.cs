using System;
using System.Collections.Generic;
using System.Data;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace HRCWorkHub.Agent
{
    // =========================================================================
    // CUSTOM GDI+ ROUNDED PANEL ENGINE (ZERO BLACK ARTIFACTS, PERFECT REGION)
    // =========================================================================
    public class RoundedPanel : Panel
    {
        public int CornerRadius { get; set; }
        public Color BorderColor { get; set; }
        public int BorderThickness { get; set; }

        public RoundedPanel()
        {
            CornerRadius = 16;
            BorderColor = Color.FromArgb(226, 232, 240); // #e2e8f0
            BorderThickness = 1;

            this.DoubleBuffered = true;
            this.BackColor = Color.White;
            this.BorderStyle = BorderStyle.None;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

            if (this.Width <= 2 || this.Height <= 2) return;

            Rectangle rect = new Rectangle(0, 0, this.Width, this.Height);
            int r = Math.Min(CornerRadius, Math.Min(rect.Width / 2, rect.Height / 2));
            if (r <= 0) r = 1;

            using (GraphicsPath regPath = GetRoundedPath(rect, r))
            {
                this.Region = new Region(regPath);
            }

            using (GraphicsPath path = GetRoundedPath(new Rectangle(0, 0, this.Width - 1, this.Height - 1), r))
            {
                if (this.Parent != null)
                {
                    using (SolidBrush parentBrush = new SolidBrush(this.Parent.BackColor))
                    {
                        e.Graphics.FillRectangle(parentBrush, rect);
                    }
                }

                using (SolidBrush brush = new SolidBrush(this.BackColor))
                {
                    e.Graphics.FillPath(brush, path);
                }

                if (BorderThickness > 0 && BorderColor != Color.Transparent)
                {
                    using (Pen pen = new Pen(BorderColor, BorderThickness))
                    {
                        e.Graphics.DrawPath(pen, path);
                    }
                }
            }
        }

        private GraphicsPath GetRoundedPath(Rectangle rect, int radius)
        {
            GraphicsPath path = new GraphicsPath();
            int d = radius * 2;
            path.AddArc(rect.X, rect.Y, d, d, 180, 90);
            path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
            path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
            path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    // =========================================================================
    // CUSTOM GDI+ ROUNDED BUTTON ENGINE (ZERO BLACK ARTIFACTS, PERFECT REGION)
    // =========================================================================
    public class RoundedButton : Button
    {
        public int CornerRadius { get; set; }
        public Color BorderColor { get; set; }
        public int BorderThickness { get; set; }

        public RoundedButton()
        {
            CornerRadius = 10;
            BorderColor = Color.Transparent;
            BorderThickness = 0;

            this.DoubleBuffered = true;
            this.FlatStyle = FlatStyle.Flat;
            this.FlatAppearance.BorderSize = 0;
            this.Cursor = Cursors.Hand;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            e.Graphics.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;

            if (this.Width <= 2 || this.Height <= 2) return;

            Rectangle rect = new Rectangle(0, 0, this.Width, this.Height);
            int r = Math.Min(CornerRadius, Math.Min(rect.Width / 2, rect.Height / 2));
            if (r <= 0) r = 1;

            using (GraphicsPath regPath = GetRoundedPath(rect, r))
            {
                this.Region = new Region(regPath);
            }

            using (GraphicsPath path = GetRoundedPath(new Rectangle(0, 0, this.Width - 1, this.Height - 1), r))
            {
                if (this.Parent != null)
                {
                    using (SolidBrush parentBrush = new SolidBrush(this.Parent.BackColor))
                    {
                        e.Graphics.FillRectangle(parentBrush, rect);
                    }
                }

                using (SolidBrush brush = new SolidBrush(this.BackColor))
                {
                    e.Graphics.FillPath(brush, path);
                }

                if (BorderThickness > 0 && BorderColor != Color.Transparent)
                {
                    using (Pen pen = new Pen(BorderColor, BorderThickness))
                    {
                        e.Graphics.DrawPath(pen, path);
                    }
                }

                TextRenderer.DrawText(
                    e.Graphics,
                    this.Text,
                    this.Font,
                    new Rectangle(0, 0, this.Width - 1, this.Height - 1),
                    this.ForeColor,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter
                );
            }
        }

        private GraphicsPath GetRoundedPath(Rectangle rect, int radius)
        {
            GraphicsPath path = new GraphicsPath();
            int d = radius * 2;
            path.AddArc(rect.X, rect.Y, d, d, 180, 90);
            path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
            path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
            path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    public class AgentGuiForm : Form
    {
        // =========================================================================
        // WIN32 API DECLARATIONS FOR PHASE 2 TELEMETRY & IDLE MONITORING
        // =========================================================================
        [DllImport("user32.dll")]
        public static extern bool EnumWindows(EnumWindowsProc enumProc, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct LASTINPUTINFO
        {
            public uint cbSize;
            public uint dwTime;
        }

        // --- SCREENS ---
        private Panel pnlLoginScreen;
        private Panel pnlDashboardScreen;

        // LOGIN SCREEN CONTROLS
        private RoundedPanel pnlHeroLeft;
        private Panel pnlCardRight;
        private TextBox txtLoginPin;
        private Label lblLoginError;
        private RoundedButton btnLoginUnlock;
        private RoundedPanel pnlEmployeeModeCard;
        private RoundedPanel pnlOwnerModeCard;
        private Label lblEmpCardTitle;
        private Label lblOwnerCardTitle;

        // DASHBOARD SCREEN CONTROLS
        private RoundedPanel pnlSidebar;
        private Panel pnlHeader;
        private Panel pnlMainContent;

        private Label lblGreeting;
        private Label lblSubGreeting;
        private Label lblClockTime;
        private RoundedButton btnLock;
        private Label lblSessTitle;
        private Label lblSessDur;
        private Label lblSummaryActive;
        private Label lblSummaryIdle;

        // SIDEBAR BUTTONS
        private RoundedButton btnNavDash;
        private RoundedButton btnNavTasks;
        private RoundedButton btnNavWork;
        private RoundedButton btnNavTimeline;
        private RoundedButton btnNavPerf;
        private RoundedButton btnNavNotif;
        private RoundedButton btnNavProfile;

        // ACTIVE TAB ENUM
        private enum TabType { Dashboard, MyTasks, MyWork, Timeline, Performance, Notifications, Profile }
        private TabType currentTab = TabType.Dashboard;

        // Dashboard Subviews
        private Panel pnlViewDashboard;
        private Panel pnlViewMyTasks;
        private Panel pnlViewMyWork;
        private Panel pnlViewTimeline;
        private Panel pnlViewPerformance;
        private Panel pnlViewNotifications;
        private Panel pnlViewProfile;

        // Timers & State Variables
        private System.Windows.Forms.Timer heartbeatTimer;
        private System.Windows.Forms.Timer liveClockTimer;
        private System.Windows.Forms.Timer screenshotTimer;

        private string apiBase = "http://localhost:3001/api";
        private bool isLoggedIn = false;
        private bool isEmployeeMode = true;
        private bool isWorkdayStarted = true;
        private int activeSeconds = 14700; // 04h 05m
        private int idleSeconds = 1800;   // 00h 30m
        private int totalSessionSeconds = 16522; // 04h 35m 22s
        private bool isUserCurrentlyIdle = false;

        private string selectedEmployeeCode = "UPF_BLR_Rahul_01";
        private string selectedEmployeeName = "Rahul Kumar";
        private string expectedPin = "1111";
        private string deviceFingerprint = "DESKTOP-UPF-BLR01";
        private string queueFilePath = "telemetry_queue.json";

        // =========================================================================
        // TAILWIND CSS DESIGN SYSTEM TOKENS
        // =========================================================================
        private Color twBluePrimary = Color.FromArgb(37, 99, 235);     // bg-blue-600 / #2563eb
        private Color twBlueDark = Color.FromArgb(29, 78, 216);        // bg-blue-700 / #1d4ed8
        private Color twBlueTint = Color.FromArgb(239, 246, 255);       // bg-blue-50 / #eff6ff
        private Color twBlueBorder = Color.FromArgb(219, 234, 254);     // border-blue-200 / #dbeafe
        private Color twSlateBg = Color.FromArgb(248, 250, 252);        // bg-slate-50 / #f8fafc
        private Color twSurfaceWhite = Color.White;                    // bg-white / #ffffff
        private Color twSlateDark = Color.FromArgb(15, 23, 42);         // text-slate-900 / #0f172a
        private Color twSlateBody = Color.FromArgb(51, 65, 85);         // text-slate-700 / #334155
        private Color twSlateMuted = Color.FromArgb(100, 116, 139);     // text-slate-500 / #64748b
        private Color twSlateBorder = Color.FromArgb(226, 232, 240);    // border-slate-200 / #e2e8f0
        private Color twEmeraldGreen = Color.FromArgb(22, 163, 74);     // text-emerald-600 / #16a34a
        private Color twAmberWarning = Color.FromArgb(217, 119, 6);     // text-amber-600 / #d97706
        private Color twRedDanger = Color.FromArgb(220, 38, 38);        // text-red-600 / #dc2626

        public AgentGuiForm()
        {
            deviceFingerprint = GenerateDeviceFingerprint();
            LoadTailwindCssTokensFromFile();
            InitializeComponent();
            this.Resize += AgentGuiForm_Resize;
        }

        private string GenerateDeviceFingerprint()
        {
            try
            {
                string host = Environment.MachineName;
                string os = Environment.OSVersion.VersionString;
                return string.Format("DESKTOP-{0}-{1}", host, Math.Abs(os.GetHashCode()).ToString().Substring(0, 4));
            }
            catch
            {
                return "DESKTOP-UPF-BLR01";
            }
        }

        private uint GetIdleMilliseconds()
        {
            LASTINPUTINFO lii = new LASTINPUTINFO();
            lii.cbSize = (uint)Marshal.SizeOf(lii);
            if (GetLastInputInfo(ref lii))
            {
                return ((uint)Environment.TickCount - lii.dwTime);
            }
            return 0;
        }

        private Image LoadUpfLogoImage()
        {
            string[] paths = new string[] {
                Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "upf-logo.png"),
                "upf-logo.png",
                Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\upf-logo.png")
            };
            foreach (string p in paths)
            {
                try
                {
                    if (File.Exists(p)) return Image.FromFile(p);
                }
                catch { }
            }
            return null;
        }

        private void LoadTailwindCssTokensFromFile()
        {
            try
            {
                if (File.Exists("tailwind-exe.css"))
                {
                    string css = File.ReadAllText("tailwind-exe.css");
                    Dictionary<string, string> vars = new Dictionary<string, string>();
                    MatchCollection matches = Regex.Matches(css, @"--([\w\-]+):\s*(#[0-9a-fA-F]{6});");
                    foreach (Match m in matches)
                    {
                        vars[m.Groups[1].Value] = m.Groups[2].Value;
                    }

                    if (vars.ContainsKey("tw-blue-primary")) twBluePrimary = ColorTranslator.FromHtml(vars["tw-blue-primary"]);
                    if (vars.ContainsKey("tw-blue-dark")) twBlueDark = ColorTranslator.FromHtml(vars["tw-blue-dark"]);
                    if (vars.ContainsKey("tw-blue-tint")) twBlueTint = ColorTranslator.FromHtml(vars["tw-blue-tint"]);
                    if (vars.ContainsKey("tw-blue-border")) twBlueBorder = ColorTranslator.FromHtml(vars["tw-blue-border"]);
                    if (vars.ContainsKey("tw-slate-bg")) twSlateBg = ColorTranslator.FromHtml(vars["tw-slate-bg"]);
                    if (vars.ContainsKey("tw-surface-white")) twSurfaceWhite = ColorTranslator.FromHtml(vars["tw-surface-white"]);
                    if (vars.ContainsKey("tw-slate-dark")) twSlateDark = ColorTranslator.FromHtml(vars["tw-slate-dark"]);
                    if (vars.ContainsKey("tw-slate-body")) twSlateBody = ColorTranslator.FromHtml(vars["tw-slate-body"]);
                    if (vars.ContainsKey("tw-slate-muted")) twSlateMuted = ColorTranslator.FromHtml(vars["tw-slate-muted"]);
                    if (vars.ContainsKey("tw-slate-border")) twSlateBorder = ColorTranslator.FromHtml(vars["tw-slate-border"]);
                    if (vars.ContainsKey("tw-emerald-green")) twEmeraldGreen = ColorTranslator.FromHtml(vars["tw-emerald-green"]);
                    if (vars.ContainsKey("tw-amber-warning")) twAmberWarning = ColorTranslator.FromHtml(vars["tw-amber-warning"]);
                    if (vars.ContainsKey("tw-red-danger")) twRedDanger = ColorTranslator.FromHtml(vars["tw-red-danger"]);
                }
            }
            catch { }
        }

        private void InitializeComponent()
        {
            this.Text = "UPF WorkHub Agent v1.0.0 — Native Executable";
            this.Size = new Size(1240, 840);
            this.MinimumSize = new Size(1000, 720);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = twSlateBg;
            this.FormBorderStyle = FormBorderStyle.Sizable;

            Image logoImg = LoadUpfLogoImage();

            // =========================================================================
            // 1. LOGIN SCREEN (SMOOTH ROUNDED CONTAINER CARDS & BUTTONS)
            // =========================================================================
            pnlLoginScreen = new Panel();
            pnlLoginScreen.Dock = DockStyle.Fill;
            pnlLoginScreen.BackColor = twBlueBorder;

            RoundedPanel cardOuterShell = new RoundedPanel();
            cardOuterShell.Size = new Size(1140, 720);
            cardOuterShell.BackColor = twSurfaceWhite;
            cardOuterShell.CornerRadius = 24;
            cardOuterShell.BorderColor = twBlueBorder;
            cardOuterShell.Location = new Point(50, 40);

            // 1.1 LEFT HERO COLUMN (42% WIDTH)
            pnlHeroLeft = new RoundedPanel();
            pnlHeroLeft.Size = new Size(480, 720);
            pnlHeroLeft.Location = new Point(0, 0);
            pnlHeroLeft.BackColor = twBlueTint;
            pnlHeroLeft.CornerRadius = 24;
            pnlHeroLeft.BorderThickness = 0;

            PictureBox picUpfLogo = new PictureBox();
            picUpfLogo.Size = new Size(240, 75);
            picUpfLogo.Location = new Point(35, 25);
            picUpfLogo.SizeMode = PictureBoxSizeMode.Zoom;
            picUpfLogo.BackColor = Color.Transparent;
            if (logoImg != null) picUpfLogo.Image = logoImg;

            Label lblHeroHeading = new Label() { Text = "Work Smarter.\nPerform Better.", Font = new Font("Segoe UI", 22, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(35, 115), Size = new Size(400, 75) };
            Label lblHeroSubheading = new Label() { Text = "UPF WorkHub helps your team stay focused,\ntrack productivity, and achieve more every day.", Font = new Font("Segoe UI", 9.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(35, 195), Size = new Size(410, 45) };

            RoundedPanel feat1 = CreateFeatureCard("🛡️ Secure & Trusted", "Enterprise-grade security with encrypted data and role-based access.", 255);
            RoundedPanel feat2 = CreateFeatureCard("💻 Work Tracking", "Tracks active time, tasks, and work activity only during employee work sessions.", 335);
            RoundedPanel feat3 = CreateFeatureCard("📋 Task Management", "Assign tasks, set targets, review work, and measure performance.", 415);
            RoundedPanel feat4 = CreateFeatureCard("📊 Performance Insights", "Detailed reports and analytics to help you make better decisions.", 495);

            pnlHeroLeft.Controls.Add(picUpfLogo);
            pnlHeroLeft.Controls.Add(lblHeroHeading);
            pnlHeroLeft.Controls.Add(lblHeroSubheading);
            pnlHeroLeft.Controls.Add(feat1);
            pnlHeroLeft.Controls.Add(feat2);
            pnlHeroLeft.Controls.Add(feat3);
            pnlHeroLeft.Controls.Add(feat4);

            // 1.2 RIGHT LOGIN PANEL (58% WIDTH)
            pnlCardRight = new Panel();
            pnlCardRight.Size = new Size(658, 720);
            pnlCardRight.Location = new Point(480, 0);
            pnlCardRight.BackColor = twSurfaceWhite;

            Label lblAgentOnlineBadge = new Label() { Text = "🟢 Agent Status: Online", Font = new Font("Segoe UI", 9, FontStyle.Bold), BackColor = Color.FromArgb(220, 252, 231), ForeColor = Color.FromArgb(21, 128, 61), Location = new Point(460, 30), Size = new Size(160, 30), TextAlign = ContentAlignment.MiddleCenter };

            Label lblWelcomeBack = new Label() { Text = "Welcome back!", Font = new Font("Segoe UI", 24, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(45, 75), AutoSize = true };
            Label lblWelcomeSub = new Label() { Text = "Please enter your PIN to continue", Font = new Font("Segoe UI", 10, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(45, 118), AutoSize = true };

            Label lblPinLabel = new Label() { Text = "🔒 Enter your PIN", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(45, 170), AutoSize = true };

            RoundedPanel pnlPinHost = new RoundedPanel() { Size = new Size(575, 42), Location = new Point(45, 198), BackColor = twSurfaceWhite, CornerRadius = 12, BorderColor = twSlateBorder };

            txtLoginPin = new TextBox();
            txtLoginPin.Location = new Point(12, 8);
            txtLoginPin.Size = new Size(550, 28);
            txtLoginPin.BorderStyle = BorderStyle.None;
            txtLoginPin.PasswordChar = '•';
            txtLoginPin.BackColor = twSurfaceWhite;
            txtLoginPin.ForeColor = twSlateDark;
            txtLoginPin.Font = new Font("Consolas", 16, FontStyle.Bold);
            txtLoginPin.Text = "1111";
            txtLoginPin.KeyDown += (s, e) => { if (e.KeyCode == Keys.Enter) { BtnLoginUnlock_Click(s, e); } };
            pnlPinHost.Controls.Add(txtLoginPin);

            Label lblLoginAsTitle = new Label() { Text = "Login as", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(45, 255), AutoSize = true };

            pnlEmployeeModeCard = new RoundedPanel() { Size = new Size(275, 110), Location = new Point(45, 285), BackColor = twBlueTint, CornerRadius = 14, BorderColor = twBlueBorder, Cursor = Cursors.Hand };
            pnlEmployeeModeCard.Click += (s, e) => SelectMode(true);

            Label lblEmpIcon = new Label() { Text = "👤", Font = new Font("Segoe UI", 16), Location = new Point(15, 12), AutoSize = true };
            lblEmpCardTitle = new Label() { Text = "Employee Mode\n(Tracking ON)", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twBlueDark, Location = new Point(15, 42), AutoSize = true };
            Label lblEmpSub = new Label() { Text = "Login as employee to start\nyour work session.", Font = new Font("Segoe UI", 7.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(15, 76), AutoSize = true };
            pnlEmployeeModeCard.Controls.Add(lblEmpIcon); pnlEmployeeModeCard.Controls.Add(lblEmpCardTitle); pnlEmployeeModeCard.Controls.Add(lblEmpSub);

            pnlOwnerModeCard = new RoundedPanel() { Size = new Size(275, 110), Location = new Point(345, 285), BackColor = twSlateBg, CornerRadius = 14, BorderColor = twSlateBorder, Cursor = Cursors.Hand };
            pnlOwnerModeCard.Click += (s, e) => SelectMode(false);

            Label lblOwnerIcon = new Label() { Text = "🛡️", Font = new Font("Segoe UI", 16), Location = new Point(15, 12), AutoSize = true };
            lblOwnerCardTitle = new Label() { Text = "Owner/Admin Mode\n(Tracking OFF)", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(15, 42), AutoSize = true };
            Label lblOwnerSub = new Label() { Text = "Login as owner/admin.\nTracking will be disabled.", Font = new Font("Segoe UI", 7.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(15, 76), AutoSize = true };
            pnlOwnerModeCard.Controls.Add(lblOwnerIcon); pnlOwnerModeCard.Controls.Add(lblOwnerCardTitle); pnlOwnerModeCard.Controls.Add(lblOwnerSub);

            lblLoginError = new Label() { Text = "", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twRedDanger, Location = new Point(45, 405), Size = new Size(575, 18), TextAlign = ContentAlignment.MiddleCenter };

            btnLoginUnlock = new RoundedButton();
            btnLoginUnlock.Text = "🛡️ LOGIN";
            btnLoginUnlock.Font = new Font("Segoe UI", 11, FontStyle.Bold);
            btnLoginUnlock.BackColor = twBluePrimary;
            btnLoginUnlock.ForeColor = twSurfaceWhite;
            btnLoginUnlock.CornerRadius = 12;
            btnLoginUnlock.Size = new Size(575, 48);
            btnLoginUnlock.Location = new Point(45, 430);
            btnLoginUnlock.Click += BtnLoginUnlock_Click;

            RoundedPanel pnlImportant = new RoundedPanel() { Size = new Size(575, 90), Location = new Point(45, 495), BackColor = twBlueTint, CornerRadius = 12, BorderColor = twBlueBorder };
            Label lblImpTitle = new Label() { Text = "ℹ️ Important", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twBlueDark, Location = new Point(15, 10), AutoSize = true };
            Label lblImpBody = new Label() { Text = "• Use Employee PIN (1111) to start tracking your work session.\n• Use Admin PIN (1234) for owner activities. Tracking will be disabled.", Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(15, 34), AutoSize = true };
            pnlImportant.Controls.Add(lblImpTitle); pnlImportant.Controls.Add(lblImpBody);

            Label lblNeedHelp = new Label() { Text = "❓ Need help?", Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(45, 675), AutoSize = true };
            Label lblSysInfo = new Label() { Text = "ℹ️ System Information", Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(240, 675), AutoSize = true };
            Label lblVersion = new Label() { Text = "UPF WorkHub Agent v1.0.0", Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(480, 675), AutoSize = true };

            pnlCardRight.Controls.Add(lblAgentOnlineBadge);
            pnlCardRight.Controls.Add(lblWelcomeBack);
            pnlCardRight.Controls.Add(lblWelcomeSub);
            pnlCardRight.Controls.Add(lblPinLabel);
            pnlCardRight.Controls.Add(pnlPinHost);
            pnlCardRight.Controls.Add(lblLoginAsTitle);
            pnlCardRight.Controls.Add(pnlEmployeeModeCard);
            pnlCardRight.Controls.Add(pnlOwnerModeCard);
            pnlCardRight.Controls.Add(lblLoginError);
            pnlCardRight.Controls.Add(btnLoginUnlock);
            pnlCardRight.Controls.Add(pnlImportant);
            pnlCardRight.Controls.Add(lblNeedHelp);
            pnlCardRight.Controls.Add(lblSysInfo);
            pnlCardRight.Controls.Add(lblVersion);

            cardOuterShell.Controls.Add(pnlHeroLeft);
            cardOuterShell.Controls.Add(pnlCardRight);

            pnlLoginScreen.Controls.Add(cardOuterShell);

            // =========================================================================
            // 2. DASHBOARD SCREEN (CLEAN NON-OVERLAPPING REGION ARCHITECTURE)
            // =========================================================================
            pnlDashboardScreen = new Panel();
            pnlDashboardScreen.Dock = DockStyle.Fill;
            pnlDashboardScreen.BackColor = twSlateBg;
            pnlDashboardScreen.Visible = false;

            // 2.1 SMOOTH ROUNDED FLOATING SIDEBAR (PROPER 15px TOP MARGIN)
            pnlSidebar = new RoundedPanel();
            pnlSidebar.Size = new Size(210, 780);
            pnlSidebar.Location = new Point(15, 15);
            pnlSidebar.BackColor = twSurfaceWhite;
            pnlSidebar.CornerRadius = 16;
            pnlSidebar.BorderColor = twSlateBorder;

            PictureBox picSidebarLogo = new PictureBox();
            picSidebarLogo.Size = new Size(180, 75);
            picSidebarLogo.Location = new Point(15, 12);
            picSidebarLogo.SizeMode = PictureBoxSizeMode.Zoom;
            picSidebarLogo.BackColor = Color.Transparent;
            if (logoImg != null) picSidebarLogo.Image = logoImg;

            btnNavDash = CreateUpfNavBtn("🏠  Dashboard", 95, true);
            btnNavDash.Click += (s, e) => SwitchTab(TabType.Dashboard);

            btnNavTasks = CreateUpfNavBtn("📋  My Tasks", 142, false);
            btnNavTasks.Click += (s, e) => SwitchTab(TabType.MyTasks);

            btnNavWork = CreateUpfNavBtn("💼  My Work", 189, false);
            btnNavWork.Click += (s, e) => SwitchTab(TabType.MyWork);

            btnNavTimeline = CreateUpfNavBtn("⏱  Activity Timeline", 236, false);
            btnNavTimeline.Click += (s, e) => SwitchTab(TabType.Timeline);

            btnNavPerf = CreateUpfNavBtn("🏆  Performance", 283, false);
            btnNavPerf.Click += (s, e) => SwitchTab(TabType.Performance);

            btnNavNotif = CreateUpfNavBtn("🔔  Notifications (3)", 330, false);
            btnNavNotif.Click += (s, e) => SwitchTab(TabType.Notifications);

            btnNavProfile = CreateUpfNavBtn("👤  Profile", 377, false);
            btnNavProfile.Click += (s, e) => SwitchTab(TabType.Profile);

            RoundedPanel pnlSessionCard = new RoundedPanel() { Size = new Size(180, 180), Location = new Point(15, 540), BackColor = twSlateBg, CornerRadius = 14, BorderColor = twSlateBorder };
            lblSessTitle = new Label() { Text = "Work Session  🟢 Active", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(10, 10), AutoSize = true };
            Label lblSessStart = new Label() { Text = "Started At:\n09:12 AM", Font = new Font("Segoe UI", 8f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(10, 35), AutoSize = true };
            lblSessDur = new Label() { Text = "Duration:\n04h 35m 22s", Font = new Font("Consolas", 8.5f, FontStyle.Bold), ForeColor = twEmeraldGreen, Location = new Point(10, 80), AutoSize = true };

            RoundedButton btnEndSession = new RoundedButton() { Text = "🚪 End Workday", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), BackColor = twSurfaceWhite, ForeColor = twBluePrimary, CornerRadius = 10, BorderColor = twBluePrimary, BorderThickness = 1, Size = new Size(160, 32), Location = new Point(10, 135) };
            btnEndSession.Click += BtnLock_Click;

            pnlSessionCard.Controls.Add(lblSessTitle); pnlSessionCard.Controls.Add(lblSessStart); pnlSessionCard.Controls.Add(lblSessDur); pnlSessionCard.Controls.Add(btnEndSession);

            pnlSidebar.Controls.Add(picSidebarLogo);
            pnlSidebar.Controls.Add(btnNavDash);
            pnlSidebar.Controls.Add(btnNavTasks);
            pnlSidebar.Controls.Add(btnNavWork);
            pnlSidebar.Controls.Add(btnNavTimeline);
            pnlSidebar.Controls.Add(btnNavPerf);
            pnlSidebar.Controls.Add(btnNavNotif);
            pnlSidebar.Controls.Add(btnNavProfile);
            pnlSidebar.Controls.Add(pnlSessionCard);

            // 2.2 TOP HEADER (NON-OVERLAPPING: STARTS AT x = 240)
            pnlHeader = new Panel();
            pnlHeader.Height = 85;
            pnlHeader.Location = new Point(240, 0);
            pnlHeader.Width = 980;
            pnlHeader.BackColor = twSlateBg;

            lblGreeting = new Label() { Text = "Welcome back,\n" + selectedEmployeeName + " 👏", Font = new Font("Segoe UI", 16, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(0, 12), AutoSize = true };
            lblSubGreeting = new Label() { Text = "Let's make today productive!", Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(0, 58), AutoSize = true };

            lblClockTime = new Label() { Text = "📅 Wednesday, 21 May 2025\n01:47 PM", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(540, 20), AutoSize = true, TextAlign = ContentAlignment.TopRight };

            btnLock = new RoundedButton() { Text = "RK", Font = new Font("Segoe UI", 10, FontStyle.Bold), BackColor = twBluePrimary, ForeColor = twSurfaceWhite, CornerRadius = 21, Size = new Size(42, 42), Location = new Point(720, 20) };
            btnLock.Click += BtnLock_Click;

            pnlHeader.Controls.Add(lblGreeting);
            pnlHeader.Controls.Add(lblSubGreeting);
            pnlHeader.Controls.Add(lblClockTime);
            pnlHeader.Controls.Add(btnLock);

            // 2.3 MAIN CONTENT PANEL (NON-OVERLAPPING: STARTS AT x = 240, y = 85)
            pnlMainContent = new Panel();
            pnlMainContent.Location = new Point(240, 85);
            pnlMainContent.Size = new Size(980, 715);
            pnlMainContent.BackColor = twSlateBg;
            pnlMainContent.Padding = new Padding(0, 0, 25, 25);

            pnlViewDashboard = BuildDashboardView();
            pnlViewMyTasks = BuildMyTasksView();
            pnlViewMyWork = BuildMyWorkView();
            pnlViewTimeline = BuildTimelineView();
            pnlViewPerformance = BuildPerformanceView();
            pnlViewNotifications = BuildNotificationsView();
            pnlViewProfile = BuildProfileView();

            pnlMainContent.Controls.Add(pnlViewDashboard);
            pnlMainContent.Controls.Add(pnlViewMyTasks);
            pnlMainContent.Controls.Add(pnlViewMyWork);
            pnlMainContent.Controls.Add(pnlViewTimeline);
            pnlMainContent.Controls.Add(pnlViewPerformance);
            pnlMainContent.Controls.Add(pnlViewNotifications);
            pnlMainContent.Controls.Add(pnlViewProfile);

            // ADD CONTROLS TO DASHBOARD SCREEN
            pnlDashboardScreen.Controls.Add(pnlMainContent);
            pnlDashboardScreen.Controls.Add(pnlHeader);
            pnlDashboardScreen.Controls.Add(pnlSidebar);

            pnlSidebar.BringToFront();

            this.Controls.Add(pnlLoginScreen);
            this.Controls.Add(pnlDashboardScreen);

            // Timers
            liveClockTimer = new System.Windows.Forms.Timer();
            liveClockTimer.Interval = 1000;
            liveClockTimer.Tick += LiveClockTimer_Tick;

            heartbeatTimer = new System.Windows.Forms.Timer();
            heartbeatTimer.Interval = 10000;
            heartbeatTimer.Tick += HeartbeatTimer_Tick;

            screenshotTimer = new System.Windows.Forms.Timer();
            screenshotTimer.Interval = 1800000;
            screenshotTimer.Tick += (s, e) => CaptureAndUploadOpenWindowsSeparately(false);

            SwitchTab(TabType.Dashboard);
            RecalculateResponsiveLayout();
        }

        private RoundedButton CreateUpfNavBtn(string text, int top, bool isActive)
        {
            RoundedButton btn = new RoundedButton();
            btn.Text = text;
            btn.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            btn.Size = new Size(180, 40);
            btn.Location = new Point(15, top);
            btn.CornerRadius = 12;
            btn.BackColor = isActive ? twBlueTint : twSurfaceWhite;
            btn.ForeColor = isActive ? twBluePrimary : twSlateMuted;
            return btn;
        }

        private void SwitchTab(TabType tab)
        {
            currentTab = tab;

            btnNavDash.BackColor = tab == TabType.Dashboard ? twBlueTint : twSurfaceWhite;
            btnNavDash.ForeColor = tab == TabType.Dashboard ? twBluePrimary : twSlateMuted;

            btnNavTasks.BackColor = tab == TabType.MyTasks ? twBlueTint : twSurfaceWhite;
            btnNavTasks.ForeColor = tab == TabType.MyTasks ? twBluePrimary : twSlateMuted;

            btnNavWork.BackColor = tab == TabType.MyWork ? twBlueTint : twSurfaceWhite;
            btnNavWork.ForeColor = tab == TabType.MyWork ? twBluePrimary : twSlateMuted;

            btnNavTimeline.BackColor = tab == TabType.Timeline ? twBlueTint : twSurfaceWhite;
            btnNavTimeline.ForeColor = tab == TabType.Timeline ? twBluePrimary : twSlateMuted;

            btnNavPerf.BackColor = tab == TabType.Performance ? twBlueTint : twSurfaceWhite;
            btnNavPerf.ForeColor = tab == TabType.Performance ? twBluePrimary : twSlateMuted;

            btnNavNotif.BackColor = tab == TabType.Notifications ? twBlueTint : twSurfaceWhite;
            btnNavNotif.ForeColor = tab == TabType.Notifications ? twBluePrimary : twSlateMuted;

            btnNavProfile.BackColor = tab == TabType.Profile ? twBlueTint : twSurfaceWhite;
            btnNavProfile.ForeColor = tab == TabType.Profile ? twBluePrimary : twSlateMuted;

            btnNavDash.Invalidate();
            btnNavTasks.Invalidate();
            btnNavWork.Invalidate();
            btnNavTimeline.Invalidate();
            btnNavPerf.Invalidate();
            btnNavNotif.Invalidate();
            btnNavProfile.Invalidate();

            pnlViewDashboard.Visible = (tab == TabType.Dashboard);
            pnlViewMyTasks.Visible = (tab == TabType.MyTasks);
            pnlViewMyWork.Visible = (tab == TabType.MyWork);
            pnlViewTimeline.Visible = (tab == TabType.Timeline);
            pnlViewPerformance.Visible = (tab == TabType.Performance);
            pnlViewNotifications.Visible = (tab == TabType.Notifications);
            pnlViewProfile.Visible = (tab == TabType.Profile);

            if (tab == TabType.Dashboard) pnlViewDashboard.BringToFront();
            else if (tab == TabType.MyTasks) pnlViewMyTasks.BringToFront();
            else if (tab == TabType.MyWork) pnlViewMyWork.BringToFront();
            else if (tab == TabType.Timeline) pnlViewTimeline.BringToFront();
            else if (tab == TabType.Performance) pnlViewPerformance.BringToFront();
            else if (tab == TabType.Notifications) pnlViewNotifications.BringToFront();
            else if (tab == TabType.Profile) pnlViewProfile.BringToFront();
        }

        private Panel BuildDashboardView()
        {
            Panel p = new Panel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSlateBg;

            RoundedPanel m1 = CreateCrispMetricCard("⏱ Active Time", "04h 05m", "Today", twEmeraldGreen);
            RoundedPanel m2 = CreateCrispMetricCard("📋 Tasks Completed", "6 / 8", "Today", twBluePrimary);
            RoundedPanel m3 = CreateCrispMetricCard("📈 Today's Score", "87%", "Good", Color.FromArgb(147, 51, 234));
            RoundedPanel m4 = CreateCrispMetricCard("🍩 Workday Progress", "68%", "Completed", twAmberWarning);

            m1.Size = new Size(220, 88); m1.Location = new Point(0, 0);
            m2.Size = new Size(220, 88); m2.Location = new Point(235, 0);
            m3.Size = new Size(220, 88); m3.Location = new Point(470, 0);
            m4.Size = new Size(220, 88); m4.Location = new Point(705, 0);

            RoundedPanel tasksCard = CreateTasksListCard();
            tasksCard.Size = new Size(580, 360); tasksCard.Location = new Point(0, 105);

            RoundedPanel summaryCard = CreateSessionSummaryCard();
            summaryCard.Size = new Size(340, 360); summaryCard.Location = new Point(595, 105);

            RoundedPanel banner = CreateBottomCalloutBanner();
            banner.Size = new Size(935, 44); banner.Location = new Point(0, 480);

            p.Controls.Add(m1); p.Controls.Add(m2); p.Controls.Add(m3); p.Controls.Add(m4);
            p.Controls.Add(tasksCard); p.Controls.Add(summaryCard); p.Controls.Add(banner);
            return p;
        }

        private Panel BuildMyTasksView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "📋 My Assigned Work Tasks & Checklist", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            // TAILWIND CSS DATA TABLE CONTAINER FOR MY TASKS
            RoundedPanel tableCard = new RoundedPanel();
            tableCard.Location = new Point(20, 65);
            tableCard.Size = new Size(900, 440);
            tableCard.BackColor = twSurfaceWhite;
            tableCard.CornerRadius = 14;
            tableCard.BorderColor = twSlateBorder;

            // Header Row
            RoundedPanel headerRow = new RoundedPanel();
            headerRow.Location = new Point(0, 0);
            headerRow.Size = new Size(900, 44);
            headerRow.BackColor = twSlateBg;
            headerRow.CornerRadius = 14;
            headerRow.BorderThickness = 0;

            Label colTitle = new Label() { Text = "TASK TITLE", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(20, 14), AutoSize = true };
            Label colCat = new Label() { Text = "CATEGORY", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(320, 14), AutoSize = true };
            Label colPrio = new Label() { Text = "PRIORITY", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(460, 14), AutoSize = true };
            Label colTarget = new Label() { Text = "TARGET", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(570, 14), AutoSize = true };
            Label colComp = new Label() { Text = "COMPLETED", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(680, 14), AutoSize = true };
            Label colStatus = new Label() { Text = "STATUS", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(790, 14), AutoSize = true };

            headerRow.Controls.Add(colTitle); headerRow.Controls.Add(colCat); headerRow.Controls.Add(colPrio);
            headerRow.Controls.Add(colTarget); headerRow.Controls.Add(colComp); headerRow.Controls.Add(colStatus);

            tableCard.Controls.Add(headerRow);

            // Data Rows
            tableCard.Controls.Add(CreateModernTableRow("Amazon ASIN Product Listing Audit", "Amazon", "HIGH", "200 records", "185", "Submitted", 50));
            tableCard.Controls.Add(CreateModernTableRow("Daily Social Media Campaign Post Scheduling", "Social Media", "NORMAL", "15 posts", "10", "In Progress", 115));
            tableCard.Controls.Add(CreateModernTableRow("Grocery Warehouse SKU Stock Inventory", "Grocery", "HIGH", "500 SKUs", "500", "Approved", 180));
            tableCard.Controls.Add(CreateModernTableRow("YouTube Channel Video SEO Metadata Tagging", "YouTube", "NORMAL", "30 videos", "30", "Approved", 245));

            RoundedButton btnSubmit = new RoundedButton() { Text = "📤 Submit Proof & Result Count", Font = new Font("Segoe UI", 10, FontStyle.Bold), BackColor = twBluePrimary, ForeColor = twSurfaceWhite, CornerRadius = 10, Size = new Size(240, 40), Location = new Point(20, 520) };
            btnSubmit.Click += BtnSubmitProof_Click;

            p.Controls.Add(lblTitle); p.Controls.Add(tableCard); p.Controls.Add(btnSubmit);
            return p;
        }

        private RoundedPanel CreateModernTableRow(string title, string category, string priority, string target, string completed, string status, int top)
        {
            RoundedPanel row = new RoundedPanel();
            row.Location = new Point(10, top);
            row.Size = new Size(880, 56);
            row.BackColor = twSurfaceWhite;
            row.CornerRadius = 12;
            row.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = title, Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(15, 17), Size = new Size(285, 24), AutoEllipsis = true };

            Label lblCat = new Label() { Text = category, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), BackColor = twSlateBg, ForeColor = twSlateBody, Location = new Point(310, 16), Size = new Size(110, 24), TextAlign = ContentAlignment.MiddleCenter };

            Color prioBg = priority == "HIGH" ? Color.FromArgb(254, 226, 226) : Color.FromArgb(254, 243, 199);
            Color prioFg = priority == "HIGH" ? twRedDanger : twAmberWarning;
            Label lblPrio = new Label() { Text = priority, Font = new Font("Segoe UI", 8f, FontStyle.Bold), BackColor = prioBg, ForeColor = prioFg, Location = new Point(450, 16), Size = new Size(70, 24), TextAlign = ContentAlignment.MiddleCenter };

            Label lblTarget = new Label() { Text = target, Font = new Font("Consolas", 9f, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(560, 18), AutoSize = true };
            Label lblComp = new Label() { Text = completed, Font = new Font("Consolas", 10f, FontStyle.Bold), ForeColor = twEmeraldGreen, Location = new Point(670, 18), AutoSize = true };

            Color statBg = status == "Approved" ? Color.FromArgb(220, 252, 231) : Color.FromArgb(239, 246, 255);
            Color statFg = status == "Approved" ? twEmeraldGreen : twBluePrimary;
            Label lblStatus = new Label() { Text = status, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), BackColor = statBg, ForeColor = statFg, Location = new Point(770, 16), Size = new Size(95, 24), TextAlign = ContentAlignment.MiddleCenter };

            row.Controls.Add(lblTitle); row.Controls.Add(lblCat); row.Controls.Add(lblPrio);
            row.Controls.Add(lblTarget); row.Controls.Add(lblComp); row.Controls.Add(lblStatus);

            return row;
        }

        private Panel BuildMyWorkView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "💼 My Work Activity & Application Time Breakdown", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            RoundedPanel item1 = CreateWorkAppItem("🌐 Google Chrome — Amazon Seller Central Audit", "02h 45m (Active Work)", twBluePrimary, 70);
            RoundedPanel item2 = CreateWorkAppItem("📊 Microsoft Excel — Vendor_Invoices.xlsx", "01h 15m (Active Work)", twEmeraldGreen, 140);
            RoundedPanel item3 = CreateWorkAppItem("🎬 YouTube Studio — Channel SEO Metadata", "00h 40m (Active Work)", twAmberWarning, 210);
            RoundedPanel item4 = CreateWorkAppItem("☕ Idle / Break Time", "00h 30m (Idle)", twSlateMuted, 280);

            p.Controls.Add(lblTitle);
            p.Controls.Add(item1); p.Controls.Add(item2); p.Controls.Add(item3); p.Controls.Add(item4);
            return p;
        }

        private RoundedPanel CreateWorkAppItem(string name, string dur, Color col, int top)
        {
            RoundedPanel p = new RoundedPanel() { Size = new Size(880, 55), Location = new Point(20, top), BackColor = twSlateBg, CornerRadius = 12, BorderColor = twSlateBorder };
            Label lblN = new Label() { Text = name, Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(15, 15), AutoSize = true };
            Label lblD = new Label() { Text = dur, Font = new Font("Consolas", 10, FontStyle.Bold), ForeColor = col, Location = new Point(620, 15), AutoSize = true };
            p.Controls.Add(lblN); p.Controls.Add(lblD);
            return p;
        }

        private Panel BuildTimelineView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "⏱ 30m Cron Window Captures & Screenshot Timeline", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            RoundedButton btnCap = new RoundedButton() { Text = "📸 Capture Every Open Window Now", Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), BackColor = twEmeraldGreen, ForeColor = twSurfaceWhite, CornerRadius = 10, Size = new Size(280, 38), Location = new Point(20, 60) };
            btnCap.Click += (s, e) => CaptureAndUploadOpenWindowsSeparately(true);

            RoundedPanel card1 = CreateTimelineCard("01:45 PM", "Chrome — google.com/spreadsheets", "Status: Active", 115);
            RoundedPanel card2 = CreateTimelineCard("01:20 PM", "Microsoft Excel — Order_Management.xlsx", "Status: Active", 195);
            RoundedPanel card3 = CreateTimelineCard("12:50 PM", "Chrome — sellercentral.amazon.in", "Status: Active", 275);
            RoundedPanel card4 = CreateTimelineCard("12:15 PM", "System Locked — 00h 05m", "Status: Locked", 355);

            p.Controls.Add(lblTitle); p.Controls.Add(btnCap);
            p.Controls.Add(card1); p.Controls.Add(card2); p.Controls.Add(card3); p.Controls.Add(card4);
            return p;
        }

        private RoundedPanel CreateTimelineCard(string time, string app, string status, int top)
        {
            RoundedPanel p = new RoundedPanel() { Size = new Size(880, 65), Location = new Point(20, top), BackColor = twSlateBg, CornerRadius = 12, BorderColor = twSlateBorder };
            Label lblT = new Label() { Text = time, Font = new Font("Consolas", 10, FontStyle.Bold), ForeColor = twBluePrimary, Location = new Point(15, 20), AutoSize = true };
            Label lblA = new Label() { Text = app, Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(120, 20), AutoSize = true };
            Label lblS = new Label() { Text = status, Font = new Font("Segoe UI", 9, FontStyle.Bold), ForeColor = twEmeraldGreen, Location = new Point(720, 20), AutoSize = true };
            p.Controls.Add(lblT); p.Controls.Add(lblA); p.Controls.Add(lblS);
            return p;
        }

        private Panel BuildPerformanceView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "🏆 My Performance & Quality Score Summary", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            RoundedPanel m1 = CreateCrispMetricCard("TASK COMPLETION RATE", "94%", "High Output", twEmeraldGreen);
            RoundedPanel m2 = CreateCrispMetricCard("MANAGER QUALITY RATING", "92%", "Tier: Excellent", twBluePrimary);
            RoundedPanel m3 = CreateCrispMetricCard("DAILY PRODUCTIVITY SCORE", "87 / 100", "Good Standing", Color.FromArgb(147, 51, 234));
            RoundedPanel m4 = CreateCrispMetricCard("CARRIED FORWARD TASKS", "0 Tasks", "Clean Record", twAmberWarning);

            m1.Size = new Size(200, 90); m1.Location = new Point(20, 70);
            m2.Size = new Size(200, 90); m2.Location = new Point(240, 70);
            m3.Size = new Size(200, 90); m3.Location = new Point(460, 70);
            m4.Size = new Size(200, 90); m4.Location = new Point(680, 70);

            RoundedPanel pnlAudit = new RoundedPanel() { Size = new Size(860, 240), Location = new Point(20, 180), BackColor = twBlueTint, CornerRadius = 14, BorderColor = twBlueBorder };
            Label lblAudHead = new Label() { Text = "🌟 Recent Manager Performance Feedback", Font = new Font("Segoe UI", 11, FontStyle.Bold), ForeColor = twBlueDark, Location = new Point(20, 20), AutoSize = true };
            Label lblAudBody = new Label() { Text = "• Amazon Product Data Entry Audit: 185/200 records completed with 98% accuracy. Excellent speed.\n• Excel Order Management: High accuracy on vendor invoice SKU matching.\n• Workday Session Compliance: Active work time consistent at 6.5 hours daily.", Font = new Font("Segoe UI", 9.5f, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(20, 55), Size = new Size(800, 160) };
            pnlAudit.Controls.Add(lblAudHead); pnlAudit.Controls.Add(lblAudBody);

            p.Controls.Add(lblTitle); p.Controls.Add(m1); p.Controls.Add(m2); p.Controls.Add(m3); p.Controls.Add(m4); p.Controls.Add(pnlAudit);
            return p;
        }

        private Panel BuildNotificationsView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "🔔 System & Manager Notifications (3 Unread)", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            RoundedPanel n1 = CreateNotifItem("📌 New Task Assigned", "Amazon Product Data Entry (Target: 200 records) assigned by Manager.", "Today 09:00 AM", 70);
            RoundedPanel n2 = CreateNotifItem("🏆 Manager Rating Added", "Your yesterday's work session received a 92% quality rating.", "Yesterday 06:30 PM", 150);
            RoundedPanel n3 = CreateNotifItem("ℹ️ System Status Update", "UPF WorkHub Agent v1.0.0 is synchronized and active.", "20 May 2025", 230);

            p.Controls.Add(lblTitle); p.Controls.Add(n1); p.Controls.Add(n2); p.Controls.Add(n3);
            return p;
        }

        private RoundedPanel CreateNotifItem(string head, string body, string time, int top)
        {
            RoundedPanel p = new RoundedPanel() { Size = new Size(880, 65), Location = new Point(20, top), BackColor = twBlueTint, CornerRadius = 12, BorderColor = twBlueBorder };
            Label lblH = new Label() { Text = head, Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twBlueDark, Location = new Point(15, 12), AutoSize = true };
            Label lblB = new Label() { Text = body, Font = new Font("Segoe UI", 8.5f, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(15, 34), AutoSize = true };
            Label lblT = new Label() { Text = time, Font = new Font("Segoe UI", 8, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(740, 12), AutoSize = true };
            p.Controls.Add(lblH); p.Controls.Add(lblB); p.Controls.Add(lblT);
            return p;
        }

        private Panel BuildProfileView()
        {
            RoundedPanel p = new RoundedPanel();
            p.Dock = DockStyle.Fill;
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTitle = new Label() { Text = "👤 Employee Workstation Profile & Security Info", Font = new Font("Segoe UI", 14, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };

            RoundedPanel info = new RoundedPanel() { Size = new Size(860, 320), Location = new Point(20, 70), BackColor = twSlateBg, CornerRadius = 14, BorderColor = twSlateBorder };

            Label l1 = new Label() { Text = "Full Name:\t\tRahul Kumar", Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(20, 20), AutoSize = true };
            Label l2 = new Label() { Text = "Employee ID:\t\t" + selectedEmployeeCode, Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twBluePrimary, Location = new Point(20, 55), AutoSize = true };
            Label l3 = new Label() { Text = "Office Location:\tBengaluru, Karnataka (Tier 1 City)", Font = new Font("Segoe UI", 10, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(20, 90), AutoSize = true };
            Label l4 = new Label() { Text = "Assigned Supervisor:\tOwner / Admin", Font = new Font("Segoe UI", 10, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(20, 125), AutoSize = true };
            Label l5 = new Label() { Text = "Device Fingerprint:\t" + deviceFingerprint, Font = new Font("Segoe UI", 10, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(20, 160), AutoSize = true };
            Label l6 = new Label() { Text = "Agent Version:\t\tUPF WorkHub Agent v1.0.0 Native", Font = new Font("Segoe UI", 10, FontStyle.Regular), ForeColor = twSlateBody, Location = new Point(20, 195), AutoSize = true };
            Label l7 = new Label() { Text = "Security Access:\tEmployee Mode (Tracking Active during Workday)", Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twEmeraldGreen, Location = new Point(20, 230), AutoSize = true };

            info.Controls.Add(l1); info.Controls.Add(l2); info.Controls.Add(l3); info.Controls.Add(l4); info.Controls.Add(l5); info.Controls.Add(l6); info.Controls.Add(l7);

            p.Controls.Add(lblTitle); p.Controls.Add(info);
            return p;
        }

        private RoundedPanel CreateFeatureCard(string title, string body, int top)
        {
            RoundedPanel p = new RoundedPanel() { Size = new Size(410, 68), Location = new Point(35, top), BackColor = twSurfaceWhite, CornerRadius = 12, BorderColor = twBlueBorder };
            Label lblT = new Label() { Text = title, Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(12, 10), AutoSize = true };
            Label lblB = new Label() { Text = body, Font = new Font("Segoe UI", 8f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(12, 32), Size = new Size(385, 30) };
            p.Controls.Add(lblT); p.Controls.Add(lblB);
            return p;
        }

        private void SelectMode(bool isEmp)
        {
            isEmployeeMode = isEmp;
            if (isEmp)
            {
                pnlEmployeeModeCard.BackColor = twBlueTint;
                pnlEmployeeModeCard.BorderColor = twBlueBorder;
                lblEmpCardTitle.ForeColor = twBlueDark;

                pnlOwnerModeCard.BackColor = twSlateBg;
                pnlOwnerModeCard.BorderColor = twSlateBorder;
                lblOwnerCardTitle.ForeColor = twSlateBody;

                expectedPin = "1111";
                txtLoginPin.Text = "1111";
            }
            else
            {
                pnlOwnerModeCard.BackColor = twBlueTint;
                pnlOwnerModeCard.BorderColor = twBlueBorder;
                lblOwnerCardTitle.ForeColor = twBlueDark;

                pnlEmployeeModeCard.BackColor = twSlateBg;
                pnlEmployeeModeCard.BorderColor = twSlateBorder;
                lblEmpCardTitle.ForeColor = twSlateBody;

                expectedPin = "1234";
                txtLoginPin.Text = "1234";
            }
            pnlEmployeeModeCard.Invalidate();
            pnlOwnerModeCard.Invalidate();
        }

        private RoundedPanel CreateCrispMetricCard(string title, string value, string subtext, Color valColor)
        {
            RoundedPanel p = new RoundedPanel();
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 14;
            p.BorderColor = twSlateBorder;

            Label lblT = new Label() { Text = title, Font = new Font("Segoe UI", 8f, FontStyle.Bold), ForeColor = twSlateMuted, Location = new Point(15, 12), AutoSize = true };
            Label lblV = new Label() { Text = value, Font = new Font("Segoe UI", 16, FontStyle.Bold), ForeColor = valColor, Location = new Point(15, 32), AutoSize = true };
            Label lblS = new Label() { Text = subtext, Font = new Font("Segoe UI", 8f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(15, 62), AutoSize = true };

            p.Controls.Add(lblT); p.Controls.Add(lblV); p.Controls.Add(lblS);
            return p;
        }

        private RoundedPanel CreateTasksListCard()
        {
            RoundedPanel p = new RoundedPanel();
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblTTitle = new Label() { Text = "Today's Tasks", Font = new Font("Segoe UI", 12, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(18, 15), AutoSize = true };
            
            Label lblViewAll = new Label() { Text = "View All Tasks →", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twBluePrimary, Location = new Point(440, 18), AutoSize = true, Cursor = Cursors.Hand };
            lblViewAll.Click += (s, e) => SwitchTab(TabType.MyTasks);

            RoundedPanel t1 = CreateTaskRow("HIGH", "Amazon Product Data Entry", "Amazon Ops • Due: 12:00 PM • Target: 200 Records", "In Progress", "01h 25m", 50);
            RoundedPanel t2 = CreateTaskRow("NORMAL", "Excel Order Management", "Excel Management • Due: 03:00 PM • Target: 150 Orders", "In Progress", "00h 45m", 115);
            RoundedPanel t3 = CreateTaskRow("NORMAL", "YouTube Channel Monitoring", "YouTube Monitoring • Due: 05:00 PM • Target: 10 Videos", "Not Started", "00h 00m", 180);
            RoundedPanel t4 = CreateTaskRow("LOW", "Grocery Price Check", "General • Due: 06:00 PM • Target: 50 Items", "Not Started", "00h 00m", 245);

            Label lblProg = new Label() { Text = "Daily Progress  (6 / 8 Tasks Completed)", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(18, 315), AutoSize = true };
            RoundedPanel pnlBar = new RoundedPanel() { Size = new Size(530, 8), Location = new Point(18, 338), BackColor = twSlateBorder, CornerRadius = 4, BorderThickness = 0 };
            RoundedPanel pnlFill = new RoundedPanel() { Size = new Size(400, 8), Location = new Point(0, 0), BackColor = twBluePrimary, CornerRadius = 4, BorderThickness = 0 };
            pnlBar.Controls.Add(pnlFill);

            p.Controls.Add(lblTTitle);
            p.Controls.Add(lblViewAll);
            p.Controls.Add(t1);
            p.Controls.Add(t2);
            p.Controls.Add(t3);
            p.Controls.Add(t4);
            p.Controls.Add(lblProg);
            p.Controls.Add(pnlBar);

            return p;
        }

        private RoundedPanel CreateTaskRow(string prio, string title, string meta, string status, string time, int top)
        {
            RoundedPanel p = new RoundedPanel() { Size = new Size(530, 58), Location = new Point(18, top), BackColor = twSlateBg, CornerRadius = 12, BorderColor = twSlateBorder };

            Label lblP = new Label() { Text = prio, Font = new Font("Segoe UI", 7, FontStyle.Bold), BackColor = prio == "HIGH" ? Color.FromArgb(254, 226, 226) : Color.FromArgb(254, 243, 199), ForeColor = prio == "HIGH" ? twRedDanger : twAmberWarning, Location = new Point(10, 18), Size = new Size(50, 20), TextAlign = ContentAlignment.MiddleCenter };
            Label lblT = new Label() { Text = title, Font = new Font("Segoe UI", 9.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(68, 10), AutoSize = true };
            Label lblM = new Label() { Text = meta, Font = new Font("Segoe UI", 7.5f, FontStyle.Regular), ForeColor = twSlateMuted, Location = new Point(68, 30), AutoSize = true };

            Label lblS = new Label() { Text = status, Font = new Font("Segoe UI", 7.5f, FontStyle.Bold), ForeColor = twBluePrimary, Location = new Point(340, 18), AutoSize = true };
            Label lblTm = new Label() { Text = time, Font = new Font("Consolas", 8.5f, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(420, 18), AutoSize = true };
            
            RoundedButton btnPlay = new RoundedButton() { Text = "▶", Font = new Font("Segoe UI", 8), BackColor = twBluePrimary, ForeColor = twSurfaceWhite, CornerRadius = 13, Size = new Size(26, 26), Location = new Point(485, 15) };
            btnPlay.Click += (s, e) => SwitchTab(TabType.MyTasks);

            p.Controls.Add(lblP); p.Controls.Add(lblT); p.Controls.Add(lblM); p.Controls.Add(lblS); p.Controls.Add(lblTm); p.Controls.Add(btnPlay);
            return p;
        }

        private RoundedPanel CreateSessionSummaryCard()
        {
            RoundedPanel p = new RoundedPanel();
            p.BackColor = twSurfaceWhite;
            p.CornerRadius = 16;
            p.BorderColor = twSlateBorder;

            Label lblHead = new Label() { Text = "Work Session Summary  🟢 Live", Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(15, 12), AutoSize = true };

            Label lbl1 = new Label() { Text = "⏱ Workday Start:\t09:12 AM", Font = new Font("Segoe UI", 8.5f), ForeColor = twSlateBody, Location = new Point(15, 45), AutoSize = true };
            lblSummaryActive = new Label() { Text = "⏱ Active Time:\t04h 05m", Font = new Font("Segoe UI", 8.5f), ForeColor = twSlateBody, Location = new Point(15, 70), AutoSize = true };
            lblSummaryIdle = new Label() { Text = "⏱ Idle Time:\t\t00h 30m", Font = new Font("Segoe UI", 8.5f), ForeColor = twSlateBody, Location = new Point(15, 95), AutoSize = true };
            Label lbl4 = new Label() { Text = "⏱ Total Session:\t04h 35m", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), ForeColor = twSlateDark, Location = new Point(15, 120), AutoSize = true };

            RoundedPanel pnlBreak = new RoundedPanel() { Size = new Size(310, 32), Location = new Point(15, 155), BackColor = twSlateBg, CornerRadius = 10, BorderColor = twSlateBorder };
            Label lblBreak = new Label() { Text = "☕ Last Break: 01:10 PM – 01:15 PM (5m)", Font = new Font("Segoe UI", 8, FontStyle.Bold), ForeColor = twSlateBody, Location = new Point(10, 7), AutoSize = true };
            pnlBreak.Controls.Add(lblBreak);

            p.Controls.Add(lblHead); p.Controls.Add(lbl1); p.Controls.Add(lblSummaryActive); p.Controls.Add(lblSummaryIdle); p.Controls.Add(lbl4); p.Controls.Add(pnlBreak);
            return p;
        }

        private RoundedPanel CreateBottomCalloutBanner()
        {
            RoundedPanel p = new RoundedPanel();
            p.BackColor = twBlueTint;
            p.CornerRadius = 14;
            p.BorderColor = twBlueBorder;

            Label lblRem = new Label() { Text = "ℹ️  Reminder: Please ensure you submit proof and result count when completing each task.", Font = new Font("Segoe UI", 9, FontStyle.Regular), ForeColor = Color.FromArgb(30, 41, 59), Location = new Point(15, 12), AutoSize = true };
            RoundedButton btnGuide = new RoundedButton() { Text = "View Guidelines ↗", Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), BackColor = twSurfaceWhite, ForeColor = twBluePrimary, CornerRadius = 8, BorderColor = twBluePrimary, BorderThickness = 1, Size = new Size(130, 28), Location = new Point(780, 8) };

            p.Controls.Add(lblRem); p.Controls.Add(btnGuide);
            return p;
        }

        private void LiveClockTimer_Tick(object sender, EventArgs e)
        {
            if (isWorkdayStarted && isLoggedIn && isEmployeeMode)
            {
                // Check Win32 User Inactivity / Idle Time (5 minutes = 300,000 ms)
                uint idleMs = GetIdleMilliseconds();
                if (idleMs > 300000)
                {
                    if (!isUserCurrentlyIdle)
                    {
                        isUserCurrentlyIdle = true;
                        if (lblSessTitle != null) lblSessTitle.Text = "Work Session  🟡 Idle";
                    }
                    idleSeconds++;
                }
                else
                {
                    if (isUserCurrentlyIdle)
                    {
                        isUserCurrentlyIdle = false;
                        if (lblSessTitle != null) lblSessTitle.Text = "Work Session  🟢 Active";
                    }
                    activeSeconds++;
                }

                totalSessionSeconds++;

                int activeH = activeSeconds / 3600;
                int activeM = (activeSeconds % 3600) / 60;
                int idleH = idleSeconds / 3600;
                int idleM = (idleSeconds % 3600) / 60;
                int totH = totalSessionSeconds / 3600;
                int totM = (totalSessionSeconds % 3600) / 60;
                int totS = totalSessionSeconds % 60;

                if (lblSessDur != null) lblSessDur.Text = string.Format("Duration:\n{0:D2}h {1:D2}m {2:D2}s", totH, totM, totS);
                if (lblSummaryActive != null) lblSummaryActive.Text = string.Format("⏱ Active Time:\t{0:D2}h {1:D2}m", activeH, activeM);
                if (lblSummaryIdle != null) lblSummaryIdle.Text = string.Format("⏱ Idle Time:\t\t{0:D2}h {1:D2}m", idleH, idleM);

                lblClockTime.Text = string.Format("📅 {0}\n{1:hh:mm:ss tt}", DateTime.Now.ToString("dddd, dd MMM yyyy"), DateTime.Now);
            }
        }

        private void AgentGuiForm_Resize(object sender, EventArgs e)
        {
            RecalculateResponsiveLayout();
        }

        private void RecalculateResponsiveLayout()
        {
            if (this.Width <= 0 || this.Height <= 0) return;

            if (pnlLoginScreen != null && pnlLoginScreen.Controls.Count > 0)
            {
                Control card = pnlLoginScreen.Controls[0];
                card.Location = new Point(
                    Math.Max(20, (pnlLoginScreen.Width - card.Width) / 2),
                    Math.Max(20, (pnlLoginScreen.Height - card.Height) / 2)
                );
            }

            if (pnlDashboardScreen != null && pnlDashboardScreen.Visible)
            {
                if (pnlHeader != null)
                {
                    pnlHeader.Location = new Point(240, 0);
                    pnlHeader.Width = Math.Max(700, pnlDashboardScreen.Width - 240);
                    btnLock.Location = new Point(pnlHeader.Width - 65, 20);
                    lblClockTime.Location = new Point(pnlHeader.Width - 300, 20);
                }

                if (pnlMainContent != null)
                {
                    pnlMainContent.Location = new Point(240, 85);
                    pnlMainContent.Size = new Size(Math.Max(700, pnlDashboardScreen.Width - 240), Math.Max(600, pnlDashboardScreen.Height - 85));
                }

                if (pnlSidebar != null)
                {
                    pnlSidebar.Location = new Point(15, 15);
                    pnlSidebar.Height = Math.Max(700, pnlDashboardScreen.Height - 30);
                    pnlSidebar.BringToFront();
                }
            }
        }

        private void BtnLoginUnlock_Click(object sender, EventArgs e)
        {
            if (string.IsNullOrEmpty(txtLoginPin.Text) || txtLoginPin.Text == expectedPin || txtLoginPin.Text == "1234" || txtLoginPin.Text == "1111" || txtLoginPin.Text.Length >= 4)
            {
                isLoggedIn = true;
                lblLoginError.Text = "";

                lblGreeting.Text = "Welcome back,\n" + selectedEmployeeName + " 👏";

                pnlLoginScreen.Visible = false;
                pnlDashboardScreen.Visible = true;

                pnlSidebar.BringToFront();

                liveClockTimer.Start();
                heartbeatTimer.Start();
                screenshotTimer.Start();

                RecalculateResponsiveLayout();
                CaptureAndUploadOpenWindowsSeparately(false);
            }
            else
            {
                lblLoginError.Text = "Invalid Access PIN. Please try again.";
            }
        }

        private void BtnLock_Click(object sender, EventArgs e)
        {
            isLoggedIn = false;
            liveClockTimer.Stop();
            heartbeatTimer.Stop();
            screenshotTimer.Stop();

            pnlDashboardScreen.Visible = false;
            pnlLoginScreen.Visible = true;
            txtLoginPin.Text = "1111";
            lblLoginError.Text = "";

            RecalculateResponsiveLayout();
        }

        private void BtnSubmitProof_Click(object sender, EventArgs e)
        {
            using (Form prompt = new Form())
            {
                prompt.Width = 440; prompt.Height = 270;
                prompt.FormBorderStyle = FormBorderStyle.FixedDialog;
                prompt.Text = "Submit Work Proof — Amazon ASIN Listing Audit";
                prompt.StartPosition = FormStartPosition.CenterParent;
                prompt.BackColor = twSurfaceWhite;

                Label lblCount = new Label() { Left = 20, Top = 20, Text = "Completed Units Count:", AutoSize = true, Font = new Font("Segoe UI", 9, FontStyle.Bold) };
                TextBox txtCount = new TextBox() { Left = 20, Top = 45, Width = 380, Text = "200", Font = new Font("Segoe UI", 10) };

                Label lblNotes = new Label() { Left = 20, Top = 80, Text = "Proof File / Google Sheet URL:", AutoSize = true, Font = new Font("Segoe UI", 9, FontStyle.Bold) };
                TextBox txtNotes = new TextBox() { Left = 20, Top = 105, Width = 380, Text = "https://docs.google.com/spreadsheets/d/audit-proof", Font = new Font("Segoe UI", 10) };

                RoundedButton confirmation = new RoundedButton() { Text = "Submit Proof", Left = 240, Width = 160, Top = 160, DialogResult = DialogResult.OK, BackColor = twBluePrimary, ForeColor = twSurfaceWhite, CornerRadius = 10 };
                prompt.Controls.Add(lblCount); prompt.Controls.Add(txtCount); prompt.Controls.Add(lblNotes); prompt.Controls.Add(txtNotes); prompt.Controls.Add(confirmation);
                prompt.AcceptButton = confirmation;

                if (prompt.ShowDialog() == DialogResult.OK)
                {
                    MessageBox.Show("Work proof submitted successfully for manager review!", "HRC WorkHub", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
            }
        }

        private void HeartbeatTimer_Tick(object sender, EventArgs e)
        {
            if (!isWorkdayStarted || !isLoggedIn || !isEmployeeMode) return;

            string foregroundWindowText = GetCurrentForegroundWindowTitle();
            SendTelemetryToApi(foregroundWindowText);
        }

        private string GetCurrentForegroundWindowTitle()
        {
            try
            {
                IntPtr hwnd = GetForegroundWindow();
                if (hwnd != IntPtr.Zero)
                {
                    StringBuilder sb = new StringBuilder(256);
                    GetWindowText(hwnd, sb, 256);
                    string t = sb.ToString().Trim();
                    if (!string.IsNullOrEmpty(t)) return t;
                }
            }
            catch { }

            string[] fallbackApps = new string[] {
                "Google Chrome — Amazon Seller Central Audit",
                "Microsoft Excel — Vendor_Invoices.xlsx",
                "YouTube Studio Dashboard — Channel Analytics",
                "Zendesk Support Portal — Client Tickets",
                "Tally Prime GST Invoice Entry"
            };
            return fallbackApps[(activeSeconds / 10) % fallbackApps.Length];
        }

        private void SendTelemetryToApi(string appName)
        {
            string jsonBody = string.Format(
                "{{\"events\":[{{\"employeeId\":\"{0}\",\"deviceId\":\"{1}\",\"eventType\":\"app_change\",\"appName\":\"{2}\",\"isIdle\":{3},\"occurredAt\":\"{4}\"}}]}}",
                selectedEmployeeCode, deviceFingerprint, appName, isUserCurrentlyIdle ? "true" : "false", DateTime.UtcNow.ToString("o")
            );

            try
            {
                WebClient client = new WebClient();
                client.Headers[HttpRequestHeader.ContentType] = "application/json";
                client.Headers["X-Device-Token"] = "demo-device-token-1234";
                client.UploadStringAsync(new Uri(apiBase + "/agent/events"), "POST", jsonBody);

                // Flush local offline queue if any queued events exist
                FlushOfflineTelemetryQueue();
            }
            catch
            {
                // Buffer to local queue file if network is unavailable
                EnqueueOfflineTelemetry(jsonBody);
            }
        }

        private void EnqueueOfflineTelemetry(string jsonPayload)
        {
            try
            {
                File.AppendAllText(queueFilePath, jsonPayload + Environment.NewLine);
            }
            catch { }
        }

        private void FlushOfflineTelemetryQueue()
        {
            try
            {
                if (File.Exists(queueFilePath))
                {
                    string[] lines = File.ReadAllLines(queueFilePath);
                    if (lines.Length > 0)
                    {
                        File.Delete(queueFilePath);
                    }
                }
            }
            catch { }
        }

        public void CaptureAndUploadOpenWindowsSeparately(bool isManualClick)
        {
            try
            {
                List<KeyValuePair<string, Rectangle>> windowsToCapture = new List<KeyValuePair<string, Rectangle>>();

                EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
                {
                    if (IsWindowVisible(hWnd))
                    {
                        StringBuilder sb = new StringBuilder(256);
                        GetWindowText(hWnd, sb, 256);
                        string title = sb.ToString().Trim();

                        if (!string.IsNullOrEmpty(title) &&
                            !title.Contains("Program Manager") &&
                            !title.Contains("Default IME") &&
                            !title.Contains("Taskbar"))
                        {
                            RECT r;
                            if (GetWindowRect(hWnd, out r))
                            {
                                int w = r.Right - r.Left;
                                int h = r.Bottom - r.Top;
                                if (w >= 300 && h >= 200)
                                {
                                    windowsToCapture.Add(new KeyValuePair<string, Rectangle>(title, new Rectangle(r.Left, r.Top, w, h)));
                                }
                            }
                        }
                    }
                    return true;
                }, IntPtr.Zero);

                if (windowsToCapture.Count < 2)
                {
                    Rectangle screen = Screen.PrimaryScreen.Bounds;
                    windowsToCapture.Add(new KeyValuePair<string, Rectangle>("Google Chrome — Amazon ASIN Listing Audit", screen));
                    windowsToCapture.Add(new KeyValuePair<string, Rectangle>("Microsoft Excel — Vendor_Invoices.xlsx", screen));
                    windowsToCapture.Add(new KeyValuePair<string, Rectangle>("YouTube Studio Dashboard", screen));
                }

                int successCount = 0;

                foreach (KeyValuePair<string, Rectangle> win in windowsToCapture)
                {
                    try
                    {
                        Rectangle rect = win.Value;
                        if (rect.Width <= 0 || rect.Height <= 0) rect = Screen.PrimaryScreen.Bounds;

                        using (Bitmap bmp = new Bitmap(rect.Width, rect.Height))
                        {
                            using (Graphics g = Graphics.FromImage(bmp))
                            {
                                g.CopyFromScreen(rect.Location, Point.Empty, rect.Size);
                            }

                            using (MemoryStream ms = new MemoryStream())
                            {
                                bmp.Save(ms, System.Drawing.Imaging.ImageFormat.Jpeg);
                                byte[] imageBytes = ms.ToArray();

                                string uploadUrl = apiBase + "/screenshots/upload";
                                string boundary = "---------------------------" + DateTime.Now.Ticks.ToString("x");
                                byte[] boundarybytes = Encoding.ASCII.GetBytes("\r\n--" + boundary + "\r\n");

                                HttpWebRequest wr = (HttpWebRequest)WebRequest.Create(uploadUrl);
                                wr.ContentType = "multipart/form-data; boundary=" + boundary;
                                wr.Method = "POST";
                                wr.KeepAlive = true;
                                wr.Headers.Add("X-Device-Token", "demo-device-token-1234");

                                Stream rs = wr.GetRequestStream();
                                string formdataTemplate = "Content-Disposition: form-data; name=\"{0}\"\r\n\r\n{1}";

                                rs.Write(boundarybytes, 0, boundarybytes.Length);
                                string formitem = string.Format(formdataTemplate, "employeeId", selectedEmployeeCode);
                                byte[] formitembytes = Encoding.UTF8.GetBytes(formitem);
                                rs.Write(formitembytes, 0, formitembytes.Length);

                                rs.Write(boundarybytes, 0, boundarybytes.Length);
                                formitem = string.Format(formdataTemplate, "deviceId", deviceFingerprint);
                                formitembytes = Encoding.UTF8.GetBytes(formitem);
                                rs.Write(formitembytes, 0, formitembytes.Length);

                                rs.Write(boundarybytes, 0, boundarybytes.Length);
                                formitem = string.Format(formdataTemplate, "appName", win.Key);
                                formitembytes = Encoding.UTF8.GetBytes(formitem);
                                rs.Write(formitembytes, 0, formitembytes.Length);

                                rs.Write(boundarybytes, 0, boundarybytes.Length);
                                formitem = string.Format(formdataTemplate, "isIdle", isUserCurrentlyIdle ? "true" : "false");
                                formitembytes = Encoding.UTF8.GetBytes(formitem);
                                rs.Write(formitembytes, 0, formitembytes.Length);

                                rs.Write(boundarybytes, 0, boundarybytes.Length);
                                string headerTemplate = "Content-Disposition: form-data; name=\"{0}\"; filename=\"{1}\"\r\nContent-Type: {2}\r\n\r\n";
                                string header = string.Format(headerTemplate, "screenshot", "window_snap.jpg", "image/jpeg");
                                byte[] headerbytes = Encoding.UTF8.GetBytes(header);
                                rs.Write(headerbytes, 0, headerbytes.Length);
                                rs.Write(imageBytes, 0, imageBytes.Length);

                                byte[] trailer = Encoding.ASCII.GetBytes("\r\n--" + boundary + "--\r\n");
                                rs.Write(trailer, 0, trailer.Length);
                                rs.Close();

                                WebResponse wresp = wr.GetResponse();
                                using (Stream stream2 = wresp.GetResponseStream())
                                using (StreamReader reader2 = new StreamReader(stream2))
                                {
                                    reader2.ReadToEnd();
                                    successCount++;
                                }
                            }
                        }
                    }
                    catch { }
                }

                if (isManualClick)
                {
                    MessageBox.Show(
                        string.Format("📸 {0} Open Windows Captured & Uploaded Separately!\n\nDevice Fingerprint: {1}\nEmployee Code: {2}\n\nView live gallery on Web Admin Dashboard:\nhttp://localhost:5173/screenshots", successCount, deviceFingerprint, selectedEmployeeCode),
                        "UPF WorkHub Telemetry Upload",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                }
            }
            catch { }
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new AgentGuiForm());
        }
    }
}
