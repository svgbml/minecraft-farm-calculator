'use strict';
// Everything that differs per tool and is needed in more than one place.
const TOOL = {
  id: 'minecraft-farm-calculator',          // name of the repository; also the prefix for everything stored in the browser
  version: '0.1.0',      // the release gets the same number, with a v in front
  file: 'Minecraft-Farm-Calculator.html',      // the finished program in dist/
  connect: [],
};
if (typeof module !== 'undefined') module.exports = TOOL;
