// The ten races. Plain CommonJS so the build script and the tests read the same file.

const imAustralia = require('./im-australia.js');
const im703PortMacquarie = require('./im703-port-macquarie.js');
const imCairns = require('./im-cairns.js');
const im703Cairns = require('./im703-cairns.js');
const imNewZealand = require('./im-new-zealand.js');
const im703Melbourne = require('./im703-melbourne.js');
const im703Geelong = require('./im703-geelong.js');
const im703SunshineCoast = require('./im703-sunshine-coast.js');
const im703WesternSydney = require('./im703-western-sydney.js');
const noosaTriathlon = require('./noosa-triathlon.js');

module.exports = {
  races: [
    imAustralia,
    im703PortMacquarie,
    imCairns,
    im703Cairns,
    imNewZealand,
    im703Melbourne,
    im703Geelong,
    im703SunshineCoast,
    im703WesternSydney,
    noosaTriathlon,
  ],
};
