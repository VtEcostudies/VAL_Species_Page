#!/bin/sh
# Serve the folder holding the VAL app folders (VAL_Data_Explorers, VAL_Species_Page, VAL_Web_Utilities),
# laid out like vtatlasoflife.org, so gbifDataConfig.js finds them the same way on every server.
# Open http://localhost:8020/VAL_Species_Page/_profile.html (or another page under VAL_Species_Page/).
cd "$(dirname "$0")/.." && python3 -m http.server 8020
