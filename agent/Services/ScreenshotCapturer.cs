using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Windows.Forms;
using HRCWorkHub.Agent.Models;

namespace HRCWorkHub.Agent.Services
{
    public class ScreenshotCapturer
    {
        /// <summary>
        /// Strict PRD §15 Screenshot Gate Logic:
        /// Returns true ONLY if:
        /// 1. Employee Mode is Active (Mode == Employee)
        /// 2. Employee has explicitly clicked START MY WORKDAY (State == Started)
        /// 3. PC is NOT idle (isIdle == false)
        /// 4. Screenshot tracking is enabled in configuration
        /// Returns FALSE for Owner Mode, Idle, or outside Workday.
        /// </summary>
        public bool CanCapture(WorkMode currentMode, WorkdayState currentWorkdayState, bool isIdle, bool isEnabled)
        {
            if (!isEnabled) return false;
            if (currentMode != WorkMode.Employee) return false; // OWNER MODE = TRACKING OFF
            if (currentWorkdayState != WorkdayState.Started) return false;
            if (isIdle) return false;

            return true;
        }

        /// <summary>
        /// Captures primary monitor screen and returns JPEG byte array.
        /// </summary>
        public byte[]? CaptureScreen()
        {
            try {
                Rectangle bounds = Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
                using Bitmap bitmap = new Bitmap(bounds.Width, bounds.Height);
                using (Graphics g = Graphics.FromImage(bitmap))
                {
                    g.CopyFromScreen(Point.Empty, Point.Empty, bounds.Size);
                }

                using MemoryStream ms = new MemoryStream();
                // Compress JPEG to 75% quality to minimize payload size
                ImageCodecInfo encoder = GetEncoderInfo(ImageFormat.Jpeg);
                System.Drawing.Imaging.Encoder qualityEncoder = System.Drawing.Imaging.Encoder.Quality;
                EncoderParameters encoderParams = new EncoderParameters(1);
                encoderParams.Param[0] = new EncoderParameter(qualityEncoder, 75L);

                bitmap.Save(ms, encoder, encoderParams);
                return ms.ToArray();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Screenshot Error] {ex.Message}");
                return null;
            }
        }

        private ImageCodecInfo GetEncoderInfo(ImageFormat format)
        {
            ImageCodecInfo[] codecs = ImageCodecInfo.GetImageEncoders();
            foreach (ImageCodecInfo codec in codecs)
            {
                if (codec.FormatID == format.Guid) return codec;
            }
            return codecs[0];
        }
    }
}
