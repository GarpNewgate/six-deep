; One file to hand out. Installs for this user only, so Windows asks for no password, and updates come to the installed game by themselves.
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!include MUI2.nsh
Name "Six Deep"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Six Deep"
RequestExecutionLevel user
BrandingText "Six Deep ${VER}"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "Six Deep"
VIAddVersionKey "FileDescription" "Six Deep setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "LegalCopyright" "Six Deep"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Six Deep.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\SixDeep"
Section
  SetOutPath "$INSTDIR"
  retry: ClearErrors
  Delete "$INSTDIR\Six Deep.exe"
  IfErrors 0 free
    MessageBox MB_RETRYCANCEL "Six Deep is still running. Close it, then try again." IDRETRY retry
    Abort
  free:
  RMDir /r "$INSTDIR\resources"
  File /r "${DIR}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\Six Deep.lnk" "$INSTDIR\Six Deep.exe"
  CreateShortCut "$SMPROGRAMS\Six Deep.lnk" "$INSTDIR\Six Deep.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Six Deep"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Six Deep.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
; the squad and the progress stay in AppData\Roaming\Six Deep, so installing again picks up where it left off
Section "Uninstall"
  Delete "$INSTDIR\Six Deep.exe"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\LICENSE*"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Six Deep.lnk"
  Delete "$SMPROGRAMS\Six Deep.lnk"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
