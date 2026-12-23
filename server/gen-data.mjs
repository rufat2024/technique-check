// Собирает server/src/data.js из app/data.js и app/lib.js (библиотека упражнений для сервера). Запускается перед тестами и деплоем.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),app=path.join(here,'..','app');
const out=fs.readFileSync(path.join(app,'data.js'),'utf8')+'\n'+fs.readFileSync(path.join(app,'lib.js'),'utf8')+'\nconst LIB_ALL=LIB.concat(LIB_GYM,LIB_EXTRA);\nexport {LIB_ALL as LIB,MUS,EQUIP,TEMPLATES,TYPES};\n';
fs.writeFileSync(path.join(here,'src','data.js'),out);console.log('server/src/data.js готов');
