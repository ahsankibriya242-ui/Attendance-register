# Education Express - Attendance

QR-based student and teacher attendance app (PWA). All data is stored in the phone's browser (LocalStorage).

## Files
- `index.html`, `styles.css`, `app.js` - the app
- `assets/logo.png` - Education Express logo
- `lib/` - QR generator and scanner libraries (bundled, so the app works offline)
- `manifest.json`, `sw.js`, `icons/` - install (PWA) and offline support

## Screens (side menu)
Home, Scan, New Account, Students (ID cards + print), Teachers, Report (+ CSV download)

## Run
Camera scanning needs HTTPS (or localhost). Quick options:
1. Upload all files to a GitHub repository, enable Settings > Pages, open the HTTPS link in Chrome, then Menu > "Add to Home screen".
2. Or run locally: `python3 -m http.server 8000` and open http://localhost:8000

## Build an APK
Open the HTTPS link at https://www.pwabuilder.com > Package for Stores > Android.
