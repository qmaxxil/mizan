// Signiert die Mac-App ad hoc ("-"), damit sie auf Apple-Silicon-Macs startet.
// Ohne Apple-Entwicklerzertifikat ist das die einzige Möglichkeit.
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
