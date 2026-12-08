// 윈도우 실행 파일에 아이콘·버전 정보 넣기 (wine 없이)
import * as ResEdit from 'resedit';
import * as PELibrary from 'pe-library';
import fs from 'fs';
const [, , exePath, icoPath, version] = process.argv;
const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const res = PELibrary.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] || ResEdit.Resource.VersionInfo.createEmpty();
const [a, b, c] = version.split('.').map(Number);
vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
const langs = vi.getAllLanguagesForStringValues();
const target = langs.length ? langs[0] : { lang: 1033, codepage: 1200 };
vi.setStringValues(target, {
  FileDescription: '231 AI', ProductName: '231 AI', CompanyName: 'Lee Sang Il',
  LegalCopyright: 'Copyright (c) 2026 Lee Sang Il', OriginalFilename: '231 AI.exe', InternalName: '231 AI',
  FileVersion: version, ProductVersion: version
});
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log('patched', exePath);
