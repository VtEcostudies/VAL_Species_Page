REM Serve the folder holding the VAL app folders, laid out like vtatlasoflife.org.
REM Open http://localhost:8002/VAL_Species_Page/_profile.html
cd /d "%~dp0.."
py -m http.server 8002
