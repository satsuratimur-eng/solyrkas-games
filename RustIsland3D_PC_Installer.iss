[Setup]
AppId={{8D4F1B6A-5E29-4C1A-9F7E-2A0C8E6B3140}
AppName=Rust Island 3D
AppVersion=1.8
AppPublisher=Solyrkas Games
DefaultDirName={autopf}\Rust Island 3D
DefaultGroupName=Rust Island 3D
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=c:\Users\Тимур\Downloads\solyrkas-games-site-v5\RustIsland3D-PC-Release
OutputBaseFilename=RustIsland3D_Setup_PC
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
DisableWelcomePage=no

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "c:\Users\Тимур\Downloads\solyrkas-games-site-v5\RustIsland3D-Unity-PhotoReal-PC\*"; DestDir: "{app}"; Excludes: "*_DoNotShip\*,*_DoNotShip,*.pdb"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Rust Island 3D"; Filename: "{app}\RustIsland3D_PhotoReal.exe"
Name: "{autodesktop}\Rust Island 3D"; Filename: "{app}\RustIsland3D_PhotoReal.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\RustIsland3D_PhotoReal.exe"; Description: "{cm:LaunchProgram,Rust Island 3D}"; Flags: nowait postinstall skipifsilent
