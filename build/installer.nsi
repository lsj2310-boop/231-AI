Unicode true
!include "MUI2.nsh"
!define APPNAME "231 AI"
!define EXENAME "231 AI.exe"
!define VERSION "1.0.0"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\231AI"
Name "${APPNAME}"
OutFile "..\dist\231AI_Setup_${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\231 AI"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1042 "ProductName" "231 AI"
VIAddVersionKey /LANG=1042 "CompanyName" "Lee Sang Il"
VIAddVersionKey /LANG=1042 "FileDescription" "231 AI 설치 프로그램"
VIAddVersionKey /LANG=1042 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1042 "LegalCopyright" "Copyright (c) 2026 Lee Sang Il"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "231 AI 설치"
!define MUI_WELCOMEPAGE_TEXT "Claude · ChatGPT · Gemini를 한 화면에서 함께 쓰는 231 AI를 설치합니다.$\r$\n$\r$\n제작자: Lee Sang Il"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXENAME}"
!define MUI_FINISHPAGE_RUN_TEXT "231 AI 바로 실행"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"

Section "Install"
  nsExec::Exec 'taskkill /F /IM "${EXENAME}"'
  SetOutPath "$INSTDIR"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall 231 AI.exe"
  CreateShortCut "$DESKTOP\231 AI.lnk" "$INSTDIR\${EXENAME}"
  CreateDirectory "$SMPROGRAMS\231 AI"
  CreateShortCut "$SMPROGRAMS\231 AI\231 AI.lnk" "$INSTDIR\${EXENAME}"
  CreateShortCut "$SMPROGRAMS\231 AI\231 AI 제거.lnk" "$INSTDIR\Uninstall 231 AI.exe"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "231 AI"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "Lee Sang Il"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXENAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall 231 AI.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${EXENAME}"'
  Delete "$DESKTOP\231 AI.lnk"
  RMDir /r "$SMPROGRAMS\231 AI"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
SectionEnd
