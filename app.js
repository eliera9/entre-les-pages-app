/*!

JSZip v3.10.1 - A JavaScript class for generating and reading zip files
<http://stuartk.com/jszip>

(c) 2009-2016 Stuart Knightley <stuart [at] stuartk.com>
Dual licenced under the MIT license or GPLv3. See https://raw.github.com/Stuk/jszip/main/LICENSE.markdown.

JSZip uses the library pako released under the MIT license :
https://github.com/nodeca/pako/blob/main/LICENSE
*/

!function(e){if("object"==typeof exports&&"undefined"!=typeof module)module.exports=e();else if("function"==typeof define&&define.amd)define([],e);else{("undefined"!=typeof window?window:"undefined"!=typeof global?global:"undefined"!=typeof self?self:this).JSZip=e()}}(function(){return function s(a,o,h){function u(r,e){if(!o[r]){if(!a[r]){var t="function"==typeof require&&require;if(!e&&t)return t(r,!0);if(l)return l(r,!0);var n=new Error("Cannot find module '"+r+"'");throw n.code="MODULE_NOT_FOUND",n}var i=o[r]={exports:{}};a[r][0].call(i.exports,function(e){var t=a[r][1][e];return u(t||e)},i,i.exports,s,a,o,h)}return o[r].exports}for(var l="function"==typeof require&&require,e=0;e<h.length;e++)u(h[e]);return u}({1:[function(e,t,r){"use strict";var d=e("./utils"),c=e("./support"),p="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";r.encode=function(e){for(var t,r,n,i,s,a,o,h=[],u=0,l=e.length,f=l,c="string"!==d.getTypeOf(e);u<e.length;)f=l-u,n=c?(t=e[u++],r=u<l?e[u++]:0,u<l?e[u++]:0):(t=e.charCodeAt(u++),r=u<l?e.charCodeAt(u++):0,u<l?e.charCodeAt(u++):0),i=t>>2,s=(3&t)<<4|r>>4,a=1<f?(15&r)<<2|n>>6:64,o=2<f?63&n:64,h.push(p.charAt(i)+p.charAt(s)+p.charAt(a)+p.charAt(o));return h.join("")},r.decode=function(e){var t,r,n,i,s,a,o=0,h=0,u="data:";if(e.substr(0,u.length)===u)throw new Error("Invalid base64 input, it looks like a data url.");var l,f=3*(e=e.replace(/[^A-Za-z0-9+/=]/g,"")).length/4;if(e.charAt(e.length-1)===p.charAt(64)&&f--,e.charAt(e.length-2)===p.charAt(64)&&f--,f%1!=0)throw new Error("Invalid base64 input, bad content length.");for(l=c.uint8array?new Uint8Array(0|f):new Array(0|f);o<e.length;)t=p.indexOf(e.charAt(o++))<<2|(i=p.indexOf(e.charAt(o++)))>>4,r=(15&i)<<4|(s=p.indexOf(e.charAt(o++)))>>2,n=(3&s)<<6|(a=p.indexOf(e.charAt(o++))),l[h++]=t,64!==s&&(l[h++]=r),64!==a&&(l[h++]=n);return l}},{"./support":30,"./utils":32}],2:[function(e,t,r){"use strict";var n=e("./external"),i=e("./stream/DataWorker"),s=e("./stream/Crc32Probe"),a=e("./stream/DataLengthProbe");function o(e,t,r,n,i){this.compressedSize=e,this.uncompressedSize=t,this.crc32=r,this.compression=n,this.compressedContent=i}o.prototype={getContentWorker:function(){var e=new i(n.Promise.resolve(this.compressedContent)).pipe(this.compression.uncompressWorker()).pipe(new a("data_length")),t=this;return e.on("end",function(){if(this.streamInfo.data_length!==t.uncompressedSize)throw new Error("Bug : uncompressed data size mismatch")}),e},getCompressedWorker:function(){return new i(n.Promise.resolve(this.compressedContent)).withStreamInfo("compressedSize",this.compressedSize).withStreamInfo("uncompressedSize",this.uncompressedSize).withStreamInfo("crc32",this.crc32).withStreamInfo("compression",this.compression)}},o.createWorkerFrom=function(e,t,r){return e.pipe(new s).pipe(new a("uncompressedSize")).pipe(t.compressWorker(r)).pipe(new a("compressedSize")).withStreamInfo("compression",t)},t.exports=o},{"./external":6,"./stream/Crc32Probe":25,"./stream/DataLengthProbe":26,"./stream/DataWorker":27}],3:[function(e,t,r){"use strict";var n=e("./stream/GenericWorker");r.STORE={magic:"\0\0",compressWorker:function(){return new n("STORE compression")},uncompressWorker:function(){return new n("STORE decompression")}},r.DEFLATE=e("./flate")},{"./flate":7,"./stream/GenericWorker":28}],4:[function(e,t,r){"use strict";var n=e("./utils");var o=function(){for(var e,t=[],r=0;r<256;r++){e=r;for(var n=0;n<8;n++)e=1&e?3988292384^e>>>1:e>>>1;t[r]=e}return t}();t.exports=function(e,t){return void 0!==e&&e.length?"string"!==n.getTypeOf(e)?function(e,t,r,n){var i=o,s=n+r;e^=-1;for(var a=n;a<s;a++)e=e>>>8^i[255&(e^t[a])];return-1^e}(0|t,e,e.length,0):function(e,t,r,n){var i=o,s=n+r;e^=-1;for(var a=n;a<s;a++)e=e>>>8^i[255&(e^t.charCodeAt(a))];return-1^e}(0|t,e,e.length,0):0}},{"./utils":32}],5:[function(e,t,r){"use strict";r.base64=!1,r.binary=!1,r.dir=!1,r.createFolders=!0,r.date=null,r.compression=null,r.compressionOptions=null,r.comment=null,r.unixPermissions=null,r.dosPermissions=null},{}],6:[function(e,t,r){"use strict";var n=null;n="undefined"!=typeof Promise?Promise:e("lie"),t.exports={Promise:n}},{lie:37}],7:[function(e,t,r){"use strict";var n="undefined"!=typeof Uint8Array&&"undefined"!=typeof Uint16Array&&"undefined"!=typeof Uint32Array,i=e("pako"),s=e("./utils"),a=e("./stream/GenericWorker"),o=n?"uint8array":"array";function h(e,t){a.call(this,"FlateWorker/"+e),this._pako=null,this._pakoAction=e,this._pakoOptions=t,this.meta={}}r.magic="\b\0",s.inherits(h,a),h.prototype.processChunk=function(e){this.meta=e.meta,null===this._pako&&this._createPako(),this._pako.push(s.transformTo(o,e.data),!1)},h.prototype.flush=function(){a.prototype.flush.call(this),null===this._pako&&this._createPako(),this._pako.push([],!0)},h.prototype.cleanUp=function(){a.prototype.cleanUp.call(this),this._pako=null},h.prototype._createPako=function(){this._pako=new i[this._pakoAction]({raw:!0,level:this._pakoOptions.level||-1});var t=this;this._pako.onData=function(e){t.push({data:e,meta:t.meta})}},r.compressWorker=function(e){return new h("Deflate",e)},r.uncompressWorker=function(){return new h("Inflate",{})}},{"./stream/GenericWorker":28,"./utils":32,pako:38}],8:[function(e,t,r){"use strict";function A(e,t){var r,n="";for(r=0;r<t;r++)n+=String.fromCharCode(255&e),e>>>=8;return n}function n(e,t,r,n,i,s){var a,o,h=e.file,u=e.compression,l=s!==O.utf8encode,f=I.transformTo("string",s(h.name)),c=I.transformTo("string",O.utf8encode(h.name)),d=h.comment,p=I.transformTo("string",s(d)),m=I.transformTo("string",O.utf8encode(d)),_=c.length!==h.name.length,g=m.length!==d.length,b="",v="",y="",w=h.dir,k=h.date,x={crc32:0,compressedSize:0,uncompressedSize:0};t&&!r||(x.crc32=e.crc32,x.compressedSize=e.compressedSize,x.uncompressedSize=e.uncompressedSize);var S=0;t&&(S|=8),l||!_&&!g||(S|=2048);var z=0,C=0;w&&(z|=16),"UNIX"===i?(C=798,z|=function(e,t){var r=e;return e||(r=t?16893:33204),(65535&r)<<16}(h.unixPermissions,w)):(C=20,z|=function(e){return 63&(e||0)}(h.dosPermissions)),a=k.getUTCHours(),a<<=6,a|=k.getUTCMinutes(),a<<=5,a|=k.getUTCSeconds()/2,o=k.getUTCFullYear()-1980,o<<=4,o|=k.getUTCMonth()+1,o<<=5,o|=k.getUTCDate(),_&&(v=A(1,1)+A(B(f),4)+c,b+="up"+A(v.length,2)+v),g&&(y=A(1,1)+A(B(p),4)+m,b+="uc"+A(y.length,2)+y);var E="";return E+="\n\0",E+=A(S,2),E+=u.magic,E+=A(a,2),E+=A(o,2),E+=A(x.crc32,4),E+=A(x.compressedSize,4),E+=A(x.uncompressedSize,4),E+=A(f.length,2),E+=A(b.length,2),{fileRecord:R.LOCAL_FILE_HEADER+E+f+b,dirRecord:R.CENTRAL_FILE_HEADER+A(C,2)+E+A(p.length,2)+"\0\0\0\0"+A(z,4)+A(n,4)+f+b+p}}var I=e("../utils"),i=e("../stream/GenericWorker"),O=e("../utf8"),B=e("../crc32"),R=e("../signature");function s(e,t,r,n){i.call(this,"ZipFileWorker"),this.bytesWritten=0,this.zipComment=t,this.zipPlatform=r,this.encodeFileName=n,this.streamFiles=e,this.accumulate=!1,this.contentBuffer=[],this.dirRecords=[],this.currentSourceOffset=0,this.entriesCount=0,this.currentFile=null,this._sources=[]}I.inherits(s,i),s.prototype.push=function(e){var t=e.meta.percent||0,r=this.entriesCount,n=this._sources.length;this.accumulate?this.contentBuffer.push(e):(this.bytesWritten+=e.data.length,i.prototype.push.call(this,{data:e.data,meta:{currentFile:this.currentFile,percent:r?(t+100*(r-n-1))/r:100}}))},s.prototype.openedSource=function(e){this.currentSourceOffset=this.bytesWritten,this.currentFile=e.file.name;var t=this.streamFiles&&!e.file.dir;if(t){var r=n(e,t,!1,this.currentSourceOffset,this.zipPlatform,this.encodeFileName);this.push({data:r.fileRecord,meta:{percent:0}})}else this.accumulate=!0},s.prototype.closedSource=function(e){this.accumulate=!1;var t=this.streamFiles&&!e.file.dir,r=n(e,t,!0,this.currentSourceOffset,this.zipPlatform,this.encodeFileName);if(this.dirRecords.push(r.dirRecord),t)this.push({data:function(e){return R.DATA_DESCRIPTOR+A(e.crc32,4)+A(e.compressedSize,4)+A(e.uncompressedSize,4)}(e),meta:{percent:100}});else for(this.push({data:r.fileRecord,meta:{percent:0}});this.contentBuffer.length;)this.push(this.contentBuffer.shift());this.currentFile=null},s.prototype.flush=function(){for(var e=this.bytesWritten,t=0;t<this.dirRecords.length;t++)this.push({data:this.dirRecords[t],meta:{percent:100}});var r=this.bytesWritten-e,n=function(e,t,r,n,i){var s=I.transformTo("string",i(n));return R.CENTRAL_DIRECTORY_END+"\0\0\0\0"+A(e,2)+A(e,2)+A(t,4)+A(r,4)+A(s.length,2)+s}(this.dirRecords.length,r,e,this.zipComment,this.encodeFileName);this.push({data:n,meta:{percent:100}})},s.prototype.prepareNextSource=function(){this.previous=this._sources.shift(),this.openedSource(this.previous.streamInfo),this.isPaused?this.previous.pause():this.previous.resume()},s.prototype.registerPrevious=function(e){this._sources.push(e);var t=this;return e.on("data",function(e){t.processChunk(e)}),e.on("end",function(){t.closedSource(t.previous.streamInfo),t._sources.length?t.prepareNextSource():t.end()}),e.on("error",function(e){t.error(e)}),this},s.prototype.resume=function(){return!!i.prototype.resume.call(this)&&(!this.previous&&this._sources.length?(this.prepareNextSource(),!0):this.previous||this._sources.length||this.generatedError?void 0:(this.end(),!0))},s.prototype.error=function(e){var t=this._sources;if(!i.prototype.error.call(this,e))return!1;for(var r=0;r<t.length;r++)try{t[r].error(e)}catch(e){}return!0},s.prototype.lock=function(){i.prototype.lock.call(this);for(var e=this._sources,t=0;t<e.length;t++)e[t].lock()},t.exports=s},{"../crc32":4,"../signature":23,"../stream/GenericWorker":28,"../utf8":31,"../utils":32}],9:[function(e,t,r){"use strict";var u=e("../compressions"),n=e("./ZipFileWorker");r.generateWorker=function(e,a,t){var o=new n(a.streamFiles,t,a.platform,a.encodeFileName),h=0;try{e.forEach(function(e,t){h++;var r=function(e,t){var r=e||t,n=u[r];if(!n)throw new Error(r+" is not a valid compression method !");return n}(t.options.compression,a.compression),n=t.options.compressionOptions||a.compressionOptions||{},i=t.dir,s=t.date;t._compressWorker(r,n).withStreamInfo("file",{name:e,dir:i,date:s,comment:t.comment||"",unixPermissions:t.unixPermissions,dosPermissions:t.dosPermissions}).pipe(o)}),o.entriesCount=h}catch(e){o.error(e)}return o}},{"../compressions":3,"./ZipFileWorker":8}],10:[function(e,t,r){"use strict";function n(){if(!(this instanceof n))return new n;if(arguments.length)throw new Error("The constructor with parameters has been removed in JSZip 3.0, please check the upgrade guide.");this.files=Object.create(null),this.comment=null,this.root="",this.clone=function(){var e=new n;for(var t in this)"function"!=typeof this[t]&&(e[t]=this[t]);return e}}(n.prototype=e("./object")).loadAsync=e("./load"),n.support=e("./support"),n.defaults=e("./defaults"),n.version="3.10.1",n.loadAsync=function(e,t){return(new n).loadAsync(e,t)},n.external=e("./external"),t.exports=n},{"./defaults":5,"./external":6,"./load":11,"./object":15,"./support":30}],11:[function(e,t,r){"use strict";var u=e("./utils"),i=e("./external"),n=e("./utf8"),s=e("./zipEntries"),a=e("./stream/Crc32Probe"),l=e("./nodejsUtils");function f(n){return new i.Promise(function(e,t){var r=n.decompressed.getContentWorker().pipe(new a);r.on("error",function(e){t(e)}).on("end",function(){r.streamInfo.crc32!==n.decompressed.crc32?t(new Error("Corrupted zip : CRC32 mismatch")):e()}).resume()})}t.exports=function(e,o){var h=this;return o=u.extend(o||{},{base64:!1,checkCRC32:!1,optimizedBinaryString:!1,createFolders:!1,decodeFileName:n.utf8decode}),l.isNode&&l.isStream(e)?i.Promise.reject(new Error("JSZip can't accept a stream when loading a zip file.")):u.prepareContent("the loaded zip file",e,!0,o.optimizedBinaryString,o.base64).then(function(e){var t=new s(o);return t.load(e),t}).then(function(e){var t=[i.Promise.resolve(e)],r=e.files;if(o.checkCRC32)for(var n=0;n<r.length;n++)t.push(f(r[n]));return i.Promise.all(t)}).then(function(e){for(var t=e.shift(),r=t.files,n=0;n<r.length;n++){var i=r[n],s=i.fileNameStr,a=u.resolve(i.fileNameStr);h.file(a,i.decompressed,{binary:!0,optimizedBinaryString:!0,date:i.date,dir:i.dir,comment:i.fileCommentStr.length?i.fileCommentStr:null,unixPermissions:i.unixPermissions,dosPermissions:i.dosPermissions,createFolders:o.createFolders}),i.dir||(h.file(a).unsafeOriginalName=s)}return t.zipComment.length&&(h.comment=t.zipComment),h})}},{"./external":6,"./nodejsUtils":14,"./stream/Crc32Probe":25,"./utf8":31,"./utils":32,"./zipEntries":33}],12:[function(e,t,r){"use strict";var n=e("../utils"),i=e("../stream/GenericWorker");function s(e,t){i.call(this,"Nodejs stream input adapter for "+e),this._upstreamEnded=!1,this._bindStream(t)}n.inherits(s,i),s.prototype._bindStream=function(e){var t=this;(this._stream=e).pause(),e.on("data",function(e){t.push({data:e,meta:{percent:0}})}).on("error",function(e){t.isPaused?this.generatedError=e:t.error(e)}).on("end",function(){t.isPaused?t._upstreamEnded=!0:t.end()})},s.prototype.pause=function(){return!!i.prototype.pause.call(this)&&(this._stream.pause(),!0)},s.prototype.resume=function(){return!!i.prototype.resume.call(this)&&(this._upstreamEnded?this.end():this._stream.resume(),!0)},t.exports=s},{"../stream/GenericWorker":28,"../utils":32}],13:[function(e,t,r){"use strict";var i=e("readable-stream").Readable;function n(e,t,r){i.call(this,t),this._helper=e;var n=this;e.on("data",function(e,t){n.push(e)||n._helper.pause(),r&&r(t)}).on("error",function(e){n.emit("error",e)}).on("end",function(){n.push(null)})}e("../utils").inherits(n,i),n.prototype._read=function(){this._helper.resume()},t.exports=n},{"../utils":32,"readable-stream":16}],14:[function(e,t,r){"use strict";t.exports={isNode:"undefined"!=typeof Buffer,newBufferFrom:function(e,t){if(Buffer.from&&Buffer.from!==Uint8Array.from)return Buffer.from(e,t);if("number"==typeof e)throw new Error('The "data" argument must not be a number');return new Buffer(e,t)},allocBuffer:function(e){if(Buffer.alloc)return Buffer.alloc(e);var t=new Buffer(e);return t.fill(0),t},isBuffer:function(e){return Buffer.isBuffer(e)},isStream:function(e){return e&&"function"==typeof e.on&&"function"==typeof e.pause&&"function"==typeof e.resume}}},{}],15:[function(e,t,r){"use strict";function s(e,t,r){var n,i=u.getTypeOf(t),s=u.extend(r||{},f);s.date=s.date||new Date,null!==s.compression&&(s.compression=s.compression.toUpperCase()),"string"==typeof s.unixPermissions&&(s.unixPermissions=parseInt(s.unixPermissions,8)),s.unixPermissions&&16384&s.unixPermissions&&(s.dir=!0),s.dosPermissions&&16&s.dosPermissions&&(s.dir=!0),s.dir&&(e=g(e)),s.createFolders&&(n=_(e))&&b.call(this,n,!0);var a="string"===i&&!1===s.binary&&!1===s.base64;r&&void 0!==r.binary||(s.binary=!a),(t instanceof c&&0===t.uncompressedSize||s.dir||!t||0===t.length)&&(s.base64=!1,s.binary=!0,t="",s.compression="STORE",i="string");var o=null;o=t instanceof c||t instanceof l?t:p.isNode&&p.isStream(t)?new m(e,t):u.prepareContent(e,t,s.binary,s.optimizedBinaryString,s.base64);var h=new d(e,o,s);this.files[e]=h}var i=e("./utf8"),u=e("./utils"),l=e("./stream/GenericWorker"),a=e("./stream/StreamHelper"),f=e("./defaults"),c=e("./compressedObject"),d=e("./zipObject"),o=e("./generate"),p=e("./nodejsUtils"),m=e("./nodejs/NodejsStreamInputAdapter"),_=function(e){"/"===e.slice(-1)&&(e=e.substring(0,e.length-1));var t=e.lastIndexOf("/");return 0<t?e.substring(0,t):""},g=function(e){return"/"!==e.slice(-1)&&(e+="/"),e},b=function(e,t){return t=void 0!==t?t:f.createFolders,e=g(e),this.files[e]||s.call(this,e,null,{dir:!0,createFolders:t}),this.files[e]};function h(e){return"[object RegExp]"===Object.prototype.toString.call(e)}var n={load:function(){throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.")},forEach:function(e){var t,r,n;for(t in this.files)n=this.files[t],(r=t.slice(this.root.length,t.length))&&t.slice(0,this.root.length)===this.root&&e(r,n)},filter:function(r){var n=[];return this.forEach(function(e,t){r(e,t)&&n.push(t)}),n},file:function(e,t,r){if(1!==arguments.length)return e=this.root+e,s.call(this,e,t,r),this;if(h(e)){var n=e;return this.filter(function(e,t){return!t.dir&&n.test(e)})}var i=this.files[this.root+e];return i&&!i.dir?i:null},folder:function(r){if(!r)return this;if(h(r))return this.filter(function(e,t){return t.dir&&r.test(e)});var e=this.root+r,t=b.call(this,e),n=this.clone();return n.root=t.name,n},remove:function(r){r=this.root+r;var e=this.files[r];if(e||("/"!==r.slice(-1)&&(r+="/"),e=this.files[r]),e&&!e.dir)delete this.files[r];else for(var t=this.filter(function(e,t){return t.name.slice(0,r.length)===r}),n=0;n<t.length;n++)delete this.files[t[n].name];return this},generate:function(){throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.")},generateInternalStream:function(e){var t,r={};try{if((r=u.extend(e||{},{streamFiles:!1,compression:"STORE",compressionOptions:null,type:"",platform:"DOS",comment:null,mimeType:"application/zip",encodeFileName:i.utf8encode})).type=r.type.toLowerCase(),r.compression=r.compression.toUpperCase(),"binarystring"===r.type&&(r.type="string"),!r.type)throw new Error("No output type specified.");u.checkSupport(r.type),"darwin"!==r.platform&&"freebsd"!==r.platform&&"linux"!==r.platform&&"sunos"!==r.platform||(r.platform="UNIX"),"win32"===r.platform&&(r.platform="DOS");var n=r.comment||this.comment||"";t=o.generateWorker(this,r,n)}catch(e){(t=new l("error")).error(e)}return new a(t,r.type||"string",r.mimeType)},generateAsync:function(e,t){return this.generateInternalStream(e).accumulate(t)},generateNodeStream:function(e,t){return(e=e||{}).type||(e.type="nodebuffer"),this.generateInternalStream(e).toNodejsStream(t)}};t.exports=n},{"./compressedObject":2,"./defaults":5,"./generate":9,"./nodejs/NodejsStreamInputAdapter":12,"./nodejsUtils":14,"./stream/GenericWorker":28,"./stream/StreamHelper":29,"./utf8":31,"./utils":32,"./zipObject":35}],16:[function(e,t,r){"use strict";t.exports=e("stream")},{stream:void 0}],17:[function(e,t,r){"use strict";var n=e("./DataReader");function i(e){n.call(this,e);for(var t=0;t<this.data.length;t++)e[t]=255&e[t]}e("../utils").inherits(i,n),i.prototype.byteAt=function(e){return this.data[this.zero+e]},i.prototype.lastIndexOfSignature=function(e){for(var t=e.charCodeAt(0),r=e.charCodeAt(1),n=e.charCodeAt(2),i=e.charCodeAt(3),s=this.length-4;0<=s;--s)if(this.data[s]===t&&this.data[s+1]===r&&this.data[s+2]===n&&this.data[s+3]===i)return s-this.zero;return-1},i.prototype.readAndCheckSignature=function(e){var t=e.charCodeAt(0),r=e.charCodeAt(1),n=e.charCodeAt(2),i=e.charCodeAt(3),s=this.readData(4);return t===s[0]&&r===s[1]&&n===s[2]&&i===s[3]},i.prototype.readData=function(e){if(this.checkOffset(e),0===e)return[];var t=this.data.slice(this.zero+this.index,this.zero+this.index+e);return this.index+=e,t},t.exports=i},{"../utils":32,"./DataReader":18}],18:[function(e,t,r){"use strict";var n=e("../utils");function i(e){this.data=e,this.length=e.length,this.index=0,this.zero=0}i.prototype={checkOffset:function(e){this.checkIndex(this.index+e)},checkIndex:function(e){if(this.length<this.zero+e||e<0)throw new Error("End of data reached (data length = "+this.length+", asked index = "+e+"). Corrupted zip ?")},setIndex:function(e){this.checkIndex(e),this.index=e},skip:function(e){this.setIndex(this.index+e)},byteAt:function(){},readInt:function(e){var t,r=0;for(this.checkOffset(e),t=this.index+e-1;t>=this.index;t--)r=(r<<8)+this.byteAt(t);return this.index+=e,r},readString:function(e){return n.transformTo("string",this.readData(e))},readData:function(){},lastIndexOfSignature:function(){},readAndCheckSignature:function(){},readDate:function(){var e=this.readInt(4);return new Date(Date.UTC(1980+(e>>25&127),(e>>21&15)-1,e>>16&31,e>>11&31,e>>5&63,(31&e)<<1))}},t.exports=i},{"../utils":32}],19:[function(e,t,r){"use strict";var n=e("./Uint8ArrayReader");function i(e){n.call(this,e)}e("../utils").inherits(i,n),i.prototype.readData=function(e){this.checkOffset(e);var t=this.data.slice(this.zero+this.index,this.zero+this.index+e);return this.index+=e,t},t.exports=i},{"../utils":32,"./Uint8ArrayReader":21}],20:[function(e,t,r){"use strict";var n=e("./DataReader");function i(e){n.call(this,e)}e("../utils").inherits(i,n),i.prototype.byteAt=function(e){return this.data.charCodeAt(this.zero+e)},i.prototype.lastIndexOfSignature=function(e){return this.data.lastIndexOf(e)-this.zero},i.prototype.readAndCheckSignature=function(e){return e===this.readData(4)},i.prototype.readData=function(e){this.checkOffset(e);var t=this.data.slice(this.zero+this.index,this.zero+this.index+e);return this.index+=e,t},t.exports=i},{"../utils":32,"./DataReader":18}],21:[function(e,t,r){"use strict";var n=e("./ArrayReader");function i(e){n.call(this,e)}e("../utils").inherits(i,n),i.prototype.readData=function(e){if(this.checkOffset(e),0===e)return new Uint8Array(0);var t=this.data.subarray(this.zero+this.index,this.zero+this.index+e);return this.index+=e,t},t.exports=i},{"../utils":32,"./ArrayReader":17}],22:[function(e,t,r){"use strict";var n=e("../utils"),i=e("../support"),s=e("./ArrayReader"),a=e("./StringReader"),o=e("./NodeBufferReader"),h=e("./Uint8ArrayReader");t.exports=function(e){var t=n.getTypeOf(e);return n.checkSupport(t),"string"!==t||i.uint8array?"nodebuffer"===t?new o(e):i.uint8array?new h(n.transformTo("uint8array",e)):new s(n.transformTo("array",e)):new a(e)}},{"../support":30,"../utils":32,"./ArrayReader":17,"./NodeBufferReader":19,"./StringReader":20,"./Uint8ArrayReader":21}],23:[function(e,t,r){"use strict";r.LOCAL_FILE_HEADER="PK",r.CENTRAL_FILE_HEADER="PK",r.CENTRAL_DIRECTORY_END="PK",r.ZIP64_CENTRAL_DIRECTORY_LOCATOR="PK",r.ZIP64_CENTRAL_DIRECTORY_END="PK",r.DATA_DESCRIPTOR="PK\b"},{}],24:[function(e,t,r){"use strict";var n=e("./GenericWorker"),i=e("../utils");function s(e){n.call(this,"ConvertWorker to "+e),this.destType=e}i.inherits(s,n),s.prototype.processChunk=function(e){this.push({data:i.transformTo(this.destType,e.data),meta:e.meta})},t.exports=s},{"../utils":32,"./GenericWorker":28}],25:[function(e,t,r){"use strict";var n=e("./GenericWorker"),i=e("../crc32");function s(){n.call(this,"Crc32Probe"),this.withStreamInfo("crc32",0)}e("../utils").inherits(s,n),s.prototype.processChunk=function(e){this.streamInfo.crc32=i(e.data,this.streamInfo.crc32||0),this.push(e)},t.exports=s},{"../crc32":4,"../utils":32,"./GenericWorker":28}],26:[function(e,t,r){"use strict";var n=e("../utils"),i=e("./GenericWorker");function s(e){i.call(this,"DataLengthProbe for "+e),this.propName=e,this.withStreamInfo(e,0)}n.inherits(s,i),s.prototype.processChunk=function(e){if(e){var t=this.streamInfo[this.propName]||0;this.streamInfo[this.propName]=t+e.data.length}i.prototype.processChunk.call(this,e)},t.exports=s},{"../utils":32,"./GenericWorker":28}],27:[function(e,t,r){"use strict";var n=e("../utils"),i=e("./GenericWorker");function s(e){i.call(this,"DataWorker");var t=this;this.dataIsReady=!1,this.index=0,this.max=0,this.data=null,this.type="",this._tickScheduled=!1,e.then(function(e){t.dataIsReady=!0,t.data=e,t.max=e&&e.length||0,t.type=n.getTypeOf(e),t.isPaused||t._tickAndRepeat()},function(e){t.error(e)})}n.inherits(s,i),s.prototype.cleanUp=function(){i.prototype.cleanUp.call(this),this.data=null},s.prototype.resume=function(){return!!i.prototype.resume.call(this)&&(!this._tickScheduled&&this.dataIsReady&&(this._tickScheduled=!0,n.delay(this._tickAndRepeat,[],this)),!0)},s.prototype._tickAndRepeat=function(){this._tickScheduled=!1,this.isPaused||this.isFinished||(this._tick(),this.isFinished||(n.delay(this._tickAndRepeat,[],this),this._tickScheduled=!0))},s.prototype._tick=function(){if(this.isPaused||this.isFinished)return!1;var e=null,t=Math.min(this.max,this.index+16384);if(this.index>=this.max)return this.end();switch(this.type){case"string":e=this.data.substring(this.index,t);break;case"uint8array":e=this.data.subarray(this.index,t);break;case"array":case"nodebuffer":e=this.data.slice(this.index,t)}return this.index=t,this.push({data:e,meta:{percent:this.max?this.index/this.max*100:0}})},t.exports=s},{"../utils":32,"./GenericWorker":28}],28:[function(e,t,r){"use strict";function n(e){this.name=e||"default",this.streamInfo={},this.generatedError=null,this.extraStreamInfo={},this.isPaused=!0,this.isFinished=!1,this.isLocked=!1,this._listeners={data:[],end:[],error:[]},this.previous=null}n.prototype={push:function(e){this.emit("data",e)},end:function(){if(this.isFinished)return!1;this.flush();try{this.emit("end"),this.cleanUp(),this.isFinished=!0}catch(e){this.emit("error",e)}return!0},error:function(e){return!this.isFinished&&(this.isPaused?this.generatedError=e:(this.isFinished=!0,this.emit("error",e),this.previous&&this.previous.error(e),this.cleanUp()),!0)},on:function(e,t){return this._listeners[e].push(t),this},cleanUp:function(){this.streamInfo=this.generatedError=this.extraStreamInfo=null,this._listeners=[]},emit:function(e,t){if(this._listeners[e])for(var r=0;r<this._listeners[e].length;r++)this._listeners[e][r].call(this,t)},pipe:function(e){return e.registerPrevious(this)},registerPrevious:function(e){if(this.isLocked)throw new Error("The stream '"+this+"' has already been used.");this.streamInfo=e.streamInfo,this.mergeStreamInfo(),this.previous=e;var t=this;return e.on("data",function(e){t.processChunk(e)}),e.on("end",function(){t.end()}),e.on("error",function(e){t.error(e)}),this},pause:function(){return!this.isPaused&&!this.isFinished&&(this.isPaused=!0,this.previous&&this.previous.pause(),!0)},resume:function(){if(!this.isPaused||this.isFinished)return!1;var e=this.isPaused=!1;return this.generatedError&&(this.error(this.generatedError),e=!0),this.previous&&this.previous.resume(),!e},flush:function(){},processChunk:function(e){this.push(e)},withStreamInfo:function(e,t){return this.extraStreamInfo[e]=t,this.mergeStreamInfo(),this},mergeStreamInfo:function(){for(var e in this.extraStreamInfo)Object.prototype.hasOwnProperty.call(this.extraStreamInfo,e)&&(this.streamInfo[e]=this.extraStreamInfo[e])},lock:function(){if(this.isLocked)throw new Error("The stream '"+this+"' has already been used.");this.isLocked=!0,this.previous&&this.previous.lock()},toString:function(){var e="Worker "+this.name;return this.previous?this.previous+" -> "+e:e}},t.exports=n},{}],29:[function(e,t,r){"use strict";var h=e("../utils"),i=e("./ConvertWorker"),s=e("./GenericWorker"),u=e("../base64"),n=e("../support"),a=e("../external"),o=null;if(n.nodestream)try{o=e("../nodejs/NodejsStreamOutputAdapter")}catch(e){}function l(e,o){return new a.Promise(function(t,r){var n=[],i=e._internalType,s=e._outputType,a=e._mimeType;e.on("data",function(e,t){n.push(e),o&&o(t)}).on("error",function(e){n=[],r(e)}).on("end",function(){try{var e=function(e,t,r){switch(e){case"blob":return h.newBlob(h.transformTo("arraybuffer",t),r);case"base64":return u.encode(t);default:return h.transformTo(e,t)}}(s,function(e,t){var r,n=0,i=null,s=0;for(r=0;r<t.length;r++)s+=t[r].length;switch(e){case"string":return t.join("");case"array":return Array.prototype.concat.apply([],t);case"uint8array":for(i=new Uint8Array(s),r=0;r<t.length;r++)i.set(t[r],n),n+=t[r].length;return i;case"nodebuffer":return Buffer.concat(t);default:throw new Error("concat : unsupported type '"+e+"'")}}(i,n),a);t(e)}catch(e){r(e)}n=[]}).resume()})}function f(e,t,r){var n=t;switch(t){case"blob":case"arraybuffer":n="uint8array";break;case"base64":n="string"}try{this._internalType=n,this._outputType=t,this._mimeType=r,h.checkSupport(n),this._worker=e.pipe(new i(n)),e.lock()}catch(e){this._worker=new s("error"),this._worker.error(e)}}f.prototype={accumulate:function(e){return l(this,e)},on:function(e,t){var r=this;return"data"===e?this._worker.on(e,function(e){t.call(r,e.data,e.meta)}):this._worker.on(e,function(){h.delay(t,arguments,r)}),this},resume:function(){return h.delay(this._worker.resume,[],this._worker),this},pause:function(){return this._worker.pause(),this},toNodejsStream:function(e){if(h.checkSupport("nodestream"),"nodebuffer"!==this._outputType)throw new Error(this._outputType+" is not supported by this method");return new o(this,{objectMode:"nodebuffer"!==this._outputType},e)}},t.exports=f},{"../base64":1,"../external":6,"../nodejs/NodejsStreamOutputAdapter":13,"../support":30,"../utils":32,"./ConvertWorker":24,"./GenericWorker":28}],30:[function(e,t,r){"use strict";if(r.base64=!0,r.array=!0,r.string=!0,r.arraybuffer="undefined"!=typeof ArrayBuffer&&"undefined"!=typeof Uint8Array,r.nodebuffer="undefined"!=typeof Buffer,r.uint8array="undefined"!=typeof Uint8Array,"undefined"==typeof ArrayBuffer)r.blob=!1;else{var n=new ArrayBuffer(0);try{r.blob=0===new Blob([n],{type:"application/zip"}).size}catch(e){try{var i=new(self.BlobBuilder||self.WebKitBlobBuilder||self.MozBlobBuilder||self.MSBlobBuilder);i.append(n),r.blob=0===i.getBlob("application/zip").size}catch(e){r.blob=!1}}}try{r.nodestream=!!e("readable-stream").Readable}catch(e){r.nodestream=!1}},{"readable-stream":16}],31:[function(e,t,s){"use strict";for(var o=e("./utils"),h=e("./support"),r=e("./nodejsUtils"),n=e("./stream/GenericWorker"),u=new Array(256),i=0;i<256;i++)u[i]=252<=i?6:248<=i?5:240<=i?4:224<=i?3:192<=i?2:1;u[254]=u[254]=1;function a(){n.call(this,"utf-8 decode"),this.leftOver=null}function l(){n.call(this,"utf-8 encode")}s.utf8encode=function(e){return h.nodebuffer?r.newBufferFrom(e,"utf-8"):function(e){var t,r,n,i,s,a=e.length,o=0;for(i=0;i<a;i++)55296==(64512&(r=e.charCodeAt(i)))&&i+1<a&&56320==(64512&(n=e.charCodeAt(i+1)))&&(r=65536+(r-55296<<10)+(n-56320),i++),o+=r<128?1:r<2048?2:r<65536?3:4;for(t=h.uint8array?new Uint8Array(o):new Array(o),i=s=0;s<o;i++)55296==(64512&(r=e.charCodeAt(i)))&&i+1<a&&56320==(64512&(n=e.charCodeAt(i+1)))&&(r=65536+(r-55296<<10)+(n-56320),i++),r<128?t[s++]=r:(r<2048?t[s++]=192|r>>>6:(r<65536?t[s++]=224|r>>>12:(t[s++]=240|r>>>18,t[s++]=128|r>>>12&63),t[s++]=128|r>>>6&63),t[s++]=128|63&r);return t}(e)},s.utf8decode=function(e){return h.nodebuffer?o.transformTo("nodebuffer",e).toString("utf-8"):function(e){var t,r,n,i,s=e.length,a=new Array(2*s);for(t=r=0;t<s;)if((n=e[t++])<128)a[r++]=n;else if(4<(i=u[n]))a[r++]=65533,t+=i-1;else{for(n&=2===i?31:3===i?15:7;1<i&&t<s;)n=n<<6|63&e[t++],i--;1<i?a[r++]=65533:n<65536?a[r++]=n:(n-=65536,a[r++]=55296|n>>10&1023,a[r++]=56320|1023&n)}return a.length!==r&&(a.subarray?a=a.subarray(0,r):a.length=r),o.applyFromCharCode(a)}(e=o.transformTo(h.uint8array?"uint8array":"array",e))},o.inherits(a,n),a.prototype.processChunk=function(e){var t=o.transformTo(h.uint8array?"uint8array":"array",e.data);if(this.leftOver&&this.leftOver.length){if(h.uint8array){var r=t;(t=new Uint8Array(r.length+this.leftOver.length)).set(this.leftOver,0),t.set(r,this.leftOver.length)}else t=this.leftOver.concat(t);this.leftOver=null}var n=function(e,t){var r;for((t=t||e.length)>e.length&&(t=e.length),r=t-1;0<=r&&128==(192&e[r]);)r--;return r<0?t:0===r?t:r+u[e[r]]>t?r:t}(t),i=t;n!==t.length&&(h.uint8array?(i=t.subarray(0,n),this.leftOver=t.subarray(n,t.length)):(i=t.slice(0,n),this.leftOver=t.slice(n,t.length))),this.push({data:s.utf8decode(i),meta:e.meta})},a.prototype.flush=function(){this.leftOver&&this.leftOver.length&&(this.push({data:s.utf8decode(this.leftOver),meta:{}}),this.leftOver=null)},s.Utf8DecodeWorker=a,o.inherits(l,n),l.prototype.processChunk=function(e){this.push({data:s.utf8encode(e.data),meta:e.meta})},s.Utf8EncodeWorker=l},{"./nodejsUtils":14,"./stream/GenericWorker":28,"./support":30,"./utils":32}],32:[function(e,t,a){"use strict";var o=e("./support"),h=e("./base64"),r=e("./nodejsUtils"),u=e("./external");function n(e){return e}function l(e,t){for(var r=0;r<e.length;++r)t[r]=255&e.charCodeAt(r);return t}e("setimmediate"),a.newBlob=function(t,r){a.checkSupport("blob");try{return new Blob([t],{type:r})}catch(e){try{var n=new(self.BlobBuilder||self.WebKitBlobBuilder||self.MozBlobBuilder||self.MSBlobBuilder);return n.append(t),n.getBlob(r)}catch(e){throw new Error("Bug : can't construct the Blob.")}}};var i={stringifyByChunk:function(e,t,r){var n=[],i=0,s=e.length;if(s<=r)return String.fromCharCode.apply(null,e);for(;i<s;)"array"===t||"nodebuffer"===t?n.push(String.fromCharCode.apply(null,e.slice(i,Math.min(i+r,s)))):n.push(String.fromCharCode.apply(null,e.subarray(i,Math.min(i+r,s)))),i+=r;return n.join("")},stringifyByChar:function(e){for(var t="",r=0;r<e.length;r++)t+=String.fromCharCode(e[r]);return t},applyCanBeUsed:{uint8array:function(){try{return o.uint8array&&1===String.fromCharCode.apply(null,new Uint8Array(1)).length}catch(e){return!1}}(),nodebuffer:function(){try{return o.nodebuffer&&1===String.fromCharCode.apply(null,r.allocBuffer(1)).length}catch(e){return!1}}()}};function s(e){var t=65536,r=a.getTypeOf(e),n=!0;if("uint8array"===r?n=i.applyCanBeUsed.uint8array:"nodebuffer"===r&&(n=i.applyCanBeUsed.nodebuffer),n)for(;1<t;)try{return i.stringifyByChunk(e,r,t)}catch(e){t=Math.floor(t/2)}return i.stringifyByChar(e)}function f(e,t){for(var r=0;r<e.length;r++)t[r]=e[r];return t}a.applyFromCharCode=s;var c={};c.string={string:n,array:function(e){return l(e,new Array(e.length))},arraybuffer:function(e){return c.string.uint8array(e).buffer},uint8array:function(e){return l(e,new Uint8Array(e.length))},nodebuffer:function(e){return l(e,r.allocBuffer(e.length))}},c.array={string:s,array:n,arraybuffer:function(e){return new Uint8Array(e).buffer},uint8array:function(e){return new Uint8Array(e)},nodebuffer:function(e){return r.newBufferFrom(e)}},c.arraybuffer={string:function(e){return s(new Uint8Array(e))},array:function(e){return f(new Uint8Array(e),new Array(e.byteLength))},arraybuffer:n,uint8array:function(e){return new Uint8Array(e)},nodebuffer:function(e){return r.newBufferFrom(new Uint8Array(e))}},c.uint8array={string:s,array:function(e){return f(e,new Array(e.length))},arraybuffer:function(e){return e.buffer},uint8array:n,nodebuffer:function(e){return r.newBufferFrom(e)}},c.nodebuffer={string:s,array:function(e){return f(e,new Array(e.length))},arraybuffer:function(e){return c.nodebuffer.uint8array(e).buffer},uint8array:function(e){return f(e,new Uint8Array(e.length))},nodebuffer:n},a.transformTo=function(e,t){if(t=t||"",!e)return t;a.checkSupport(e);var r=a.getTypeOf(t);return c[r][e](t)},a.resolve=function(e){for(var t=e.split("/"),r=[],n=0;n<t.length;n++){var i=t[n];"."===i||""===i&&0!==n&&n!==t.length-1||(".."===i?r.pop():r.push(i))}return r.join("/")},a.getTypeOf=function(e){return"string"==typeof e?"string":"[object Array]"===Object.prototype.toString.call(e)?"array":o.nodebuffer&&r.isBuffer(e)?"nodebuffer":o.uint8array&&e instanceof Uint8Array?"uint8array":o.arraybuffer&&e instanceof ArrayBuffer?"arraybuffer":void 0},a.checkSupport=function(e){if(!o[e.toLowerCase()])throw new Error(e+" is not supported by this platform")},a.MAX_VALUE_16BITS=65535,a.MAX_VALUE_32BITS=-1,a.pretty=function(e){var t,r,n="";for(r=0;r<(e||"").length;r++)n+="\\x"+((t=e.charCodeAt(r))<16?"0":"")+t.toString(16).toUpperCase();return n},a.delay=function(e,t,r){setImmediate(function(){e.apply(r||null,t||[])})},a.inherits=function(e,t){function r(){}r.prototype=t.prototype,e.prototype=new r},a.extend=function(){var e,t,r={};for(e=0;e<arguments.length;e++)for(t in arguments[e])Object.prototype.hasOwnProperty.call(arguments[e],t)&&void 0===r[t]&&(r[t]=arguments[e][t]);return r},a.prepareContent=function(r,e,n,i,s){return u.Promise.resolve(e).then(function(n){return o.blob&&(n instanceof Blob||-1!==["[object File]","[object Blob]"].indexOf(Object.prototype.toString.call(n)))&&"undefined"!=typeof FileReader?new u.Promise(function(t,r){var e=new FileReader;e.onload=function(e){t(e.target.result)},e.onerror=function(e){r(e.target.error)},e.readAsArrayBuffer(n)}):n}).then(function(e){var t=a.getTypeOf(e);return t?("arraybuffer"===t?e=a.transformTo("uint8array",e):"string"===t&&(s?e=h.decode(e):n&&!0!==i&&(e=function(e){return l(e,o.uint8array?new Uint8Array(e.length):new Array(e.length))}(e))),e):u.Promise.reject(new Error("Can't read the data of '"+r+"'. Is it in a supported JavaScript type (String, Blob, ArrayBuffer, etc) ?"))})}},{"./base64":1,"./external":6,"./nodejsUtils":14,"./support":30,setimmediate:54}],33:[function(e,t,r){"use strict";var n=e("./reader/readerFor"),i=e("./utils"),s=e("./signature"),a=e("./zipEntry"),o=e("./support");function h(e){this.files=[],this.loadOptions=e}h.prototype={checkSignature:function(e){if(!this.reader.readAndCheckSignature(e)){this.reader.index-=4;var t=this.reader.readString(4);throw new Error("Corrupted zip or bug: unexpected signature ("+i.pretty(t)+", expected "+i.pretty(e)+")")}},isSignature:function(e,t){var r=this.reader.index;this.reader.setIndex(e);var n=this.reader.readString(4)===t;return this.reader.setIndex(r),n},readBlockEndOfCentral:function(){this.diskNumber=this.reader.readInt(2),this.diskWithCentralDirStart=this.reader.readInt(2),this.centralDirRecordsOnThisDisk=this.reader.readInt(2),this.centralDirRecords=this.reader.readInt(2),this.centralDirSize=this.reader.readInt(4),this.centralDirOffset=this.reader.readInt(4),this.zipCommentLength=this.reader.readInt(2);var e=this.reader.readData(this.zipCommentLength),t=o.uint8array?"uint8array":"array",r=i.transformTo(t,e);this.zipComment=this.loadOptions.decodeFileName(r)},readBlockZip64EndOfCentral:function(){this.zip64EndOfCentralSize=this.reader.readInt(8),this.reader.skip(4),this.diskNumber=this.reader.readInt(4),this.diskWithCentralDirStart=this.reader.readInt(4),this.centralDirRecordsOnThisDisk=this.reader.readInt(8),this.centralDirRecords=this.reader.readInt(8),this.centralDirSize=this.reader.readInt(8),this.centralDirOffset=this.reader.readInt(8),this.zip64ExtensibleData={};for(var e,t,r,n=this.zip64EndOfCentralSize-44;0<n;)e=this.reader.readInt(2),t=this.reader.readInt(4),r=this.reader.readData(t),this.zip64ExtensibleData[e]={id:e,length:t,value:r}},readBlockZip64EndOfCentralLocator:function(){if(this.diskWithZip64CentralDirStart=this.reader.readInt(4),this.relativeOffsetEndOfZip64CentralDir=this.reader.readInt(8),this.disksCount=this.reader.readInt(4),1<this.disksCount)throw new Error("Multi-volumes zip are not supported")},readLocalFiles:function(){var e,t;for(e=0;e<this.files.length;e++)t=this.files[e],this.reader.setIndex(t.localHeaderOffset),this.checkSignature(s.LOCAL_FILE_HEADER),t.readLocalPart(this.reader),t.handleUTF8(),t.processAttributes()},readCentralDir:function(){var e;for(this.reader.setIndex(this.centralDirOffset);this.reader.readAndCheckSignature(s.CENTRAL_FILE_HEADER);)(e=new a({zip64:this.zip64},this.loadOptions)).readCentralPart(this.reader),this.files.push(e);if(this.centralDirRecords!==this.files.length&&0!==this.centralDirRecords&&0===this.files.length)throw new Error("Corrupted zip or bug: expected "+this.centralDirRecords+" records in central dir, got "+this.files.length)},readEndOfCentral:function(){var e=this.reader.lastIndexOfSignature(s.CENTRAL_DIRECTORY_END);if(e<0)throw!this.isSignature(0,s.LOCAL_FILE_HEADER)?new Error("Can't find end of central directory : is this a zip file ? If it is, see https://stuk.github.io/jszip/documentation/howto/read_zip.html"):new Error("Corrupted zip: can't find end of central directory");this.reader.setIndex(e);var t=e;if(this.checkSignature(s.CENTRAL_DIRECTORY_END),this.readBlockEndOfCentral(),this.diskNumber===i.MAX_VALUE_16BITS||this.diskWithCentralDirStart===i.MAX_VALUE_16BITS||this.centralDirRecordsOnThisDisk===i.MAX_VALUE_16BITS||this.centralDirRecords===i.MAX_VALUE_16BITS||this.centralDirSize===i.MAX_VALUE_32BITS||this.centralDirOffset===i.MAX_VALUE_32BITS){if(this.zip64=!0,(e=this.reader.lastIndexOfSignature(s.ZIP64_CENTRAL_DIRECTORY_LOCATOR))<0)throw new Error("Corrupted zip: can't find the ZIP64 end of central directory locator");if(this.reader.setIndex(e),this.checkSignature(s.ZIP64_CENTRAL_DIRECTORY_LOCATOR),this.readBlockZip64EndOfCentralLocator(),!this.isSignature(this.relativeOffsetEndOfZip64CentralDir,s.ZIP64_CENTRAL_DIRECTORY_END)&&(this.relativeOffsetEndOfZip64CentralDir=this.reader.lastIndexOfSignature(s.ZIP64_CENTRAL_DIRECTORY_END),this.relativeOffsetEndOfZip64CentralDir<0))throw new Error("Corrupted zip: can't find the ZIP64 end of central directory");this.reader.setIndex(this.relativeOffsetEndOfZip64CentralDir),this.checkSignature(s.ZIP64_CENTRAL_DIRECTORY_END),this.readBlockZip64EndOfCentral()}var r=this.centralDirOffset+this.centralDirSize;this.zip64&&(r+=20,r+=12+this.zip64EndOfCentralSize);var n=t-r;if(0<n)this.isSignature(t,s.CENTRAL_FILE_HEADER)||(this.reader.zero=n);else if(n<0)throw new Error("Corrupted zip: missing "+Math.abs(n)+" bytes.")},prepareReader:function(e){this.reader=n(e)},load:function(e){this.prepareReader(e),this.readEndOfCentral(),this.readCentralDir(),this.readLocalFiles()}},t.exports=h},{"./reader/readerFor":22,"./signature":23,"./support":30,"./utils":32,"./zipEntry":34}],34:[function(e,t,r){"use strict";var n=e("./reader/readerFor"),s=e("./utils"),i=e("./compressedObject"),a=e("./crc32"),o=e("./utf8"),h=e("./compressions"),u=e("./support");function l(e,t){this.options=e,this.loadOptions=t}l.prototype={isEncrypted:function(){return 1==(1&this.bitFlag)},useUTF8:function(){return 2048==(2048&this.bitFlag)},readLocalPart:function(e){var t,r;if(e.skip(22),this.fileNameLength=e.readInt(2),r=e.readInt(2),this.fileName=e.readData(this.fileNameLength),e.skip(r),-1===this.compressedSize||-1===this.uncompressedSize)throw new Error("Bug or corrupted zip : didn't get enough information from the central directory (compressedSize === -1 || uncompressedSize === -1)");if(null===(t=function(e){for(var t in h)if(Object.prototype.hasOwnProperty.call(h,t)&&h[t].magic===e)return h[t];return null}(this.compressionMethod)))throw new Error("Corrupted zip : compression "+s.pretty(this.compressionMethod)+" unknown (inner file : "+s.transformTo("string",this.fileName)+")");this.decompressed=new i(this.compressedSize,this.uncompressedSize,this.crc32,t,e.readData(this.compressedSize))},readCentralPart:function(e){this.versionMadeBy=e.readInt(2),e.skip(2),this.bitFlag=e.readInt(2),this.compressionMethod=e.readString(2),this.date=e.readDate(),this.crc32=e.readInt(4),this.compressedSize=e.readInt(4),this.uncompressedSize=e.readInt(4);var t=e.readInt(2);if(this.extraFieldsLength=e.readInt(2),this.fileCommentLength=e.readInt(2),this.diskNumberStart=e.readInt(2),this.internalFileAttributes=e.readInt(2),this.externalFileAttributes=e.readInt(4),this.localHeaderOffset=e.readInt(4),this.isEncrypted())throw new Error("Encrypted zip are not supported");e.skip(t),this.readExtraFields(e),this.parseZIP64ExtraField(e),this.fileComment=e.readData(this.fileCommentLength)},processAttributes:function(){this.unixPermissions=null,this.dosPermissions=null;var e=this.versionMadeBy>>8;this.dir=!!(16&this.externalFileAttributes),0==e&&(this.dosPermissions=63&this.externalFileAttributes),3==e&&(this.unixPermissions=this.externalFileAttributes>>16&65535),this.dir||"/"!==this.fileNameStr.slice(-1)||(this.dir=!0)},parseZIP64ExtraField:function(){if(this.extraFields[1]){var e=n(this.extraFields[1].value);this.uncompressedSize===s.MAX_VALUE_32BITS&&(this.uncompressedSize=e.readInt(8)),this.compressedSize===s.MAX_VALUE_32BITS&&(this.compressedSize=e.readInt(8)),this.localHeaderOffset===s.MAX_VALUE_32BITS&&(this.localHeaderOffset=e.readInt(8)),this.diskNumberStart===s.MAX_VALUE_32BITS&&(this.diskNumberStart=e.readInt(4))}},readExtraFields:function(e){var t,r,n,i=e.index+this.extraFieldsLength;for(this.extraFields||(this.extraFields={});e.index+4<i;)t=e.readInt(2),r=e.readInt(2),n=e.readData(r),this.extraFields[t]={id:t,length:r,value:n};e.setIndex(i)},handleUTF8:function(){var e=u.uint8array?"uint8array":"array";if(this.useUTF8())this.fileNameStr=o.utf8decode(this.fileName),this.fileCommentStr=o.utf8decode(this.fileComment);else{var t=this.findExtraFieldUnicodePath();if(null!==t)this.fileNameStr=t;else{var r=s.transformTo(e,this.fileName);this.fileNameStr=this.loadOptions.decodeFileName(r)}var n=this.findExtraFieldUnicodeComment();if(null!==n)this.fileCommentStr=n;else{var i=s.transformTo(e,this.fileComment);this.fileCommentStr=this.loadOptions.decodeFileName(i)}}},findExtraFieldUnicodePath:function(){var e=this.extraFields[28789];if(e){var t=n(e.value);return 1!==t.readInt(1)?null:a(this.fileName)!==t.readInt(4)?null:o.utf8decode(t.readData(e.length-5))}return null},findExtraFieldUnicodeComment:function(){var e=this.extraFields[25461];if(e){var t=n(e.value);return 1!==t.readInt(1)?null:a(this.fileComment)!==t.readInt(4)?null:o.utf8decode(t.readData(e.length-5))}return null}},t.exports=l},{"./compressedObject":2,"./compressions":3,"./crc32":4,"./reader/readerFor":22,"./support":30,"./utf8":31,"./utils":32}],35:[function(e,t,r){"use strict";function n(e,t,r){this.name=e,this.dir=r.dir,this.date=r.date,this.comment=r.comment,this.unixPermissions=r.unixPermissions,this.dosPermissions=r.dosPermissions,this._data=t,this._dataBinary=r.binary,this.options={compression:r.compression,compressionOptions:r.compressionOptions}}var s=e("./stream/StreamHelper"),i=e("./stream/DataWorker"),a=e("./utf8"),o=e("./compressedObject"),h=e("./stream/GenericWorker");n.prototype={internalStream:function(e){var t=null,r="string";try{if(!e)throw new Error("No output type specified.");var n="string"===(r=e.toLowerCase())||"text"===r;"binarystring"!==r&&"text"!==r||(r="string"),t=this._decompressWorker();var i=!this._dataBinary;i&&!n&&(t=t.pipe(new a.Utf8EncodeWorker)),!i&&n&&(t=t.pipe(new a.Utf8DecodeWorker))}catch(e){(t=new h("error")).error(e)}return new s(t,r,"")},async:function(e,t){return this.internalStream(e).accumulate(t)},nodeStream:function(e,t){return this.internalStream(e||"nodebuffer").toNodejsStream(t)},_compressWorker:function(e,t){if(this._data instanceof o&&this._data.compression.magic===e.magic)return this._data.getCompressedWorker();var r=this._decompressWorker();return this._dataBinary||(r=r.pipe(new a.Utf8EncodeWorker)),o.createWorkerFrom(r,e,t)},_decompressWorker:function(){return this._data instanceof o?this._data.getContentWorker():this._data instanceof h?this._data:new i(this._data)}};for(var u=["asText","asBinary","asNodeBuffer","asUint8Array","asArrayBuffer"],l=function(){throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.")},f=0;f<u.length;f++)n.prototype[u[f]]=l;t.exports=n},{"./compressedObject":2,"./stream/DataWorker":27,"./stream/GenericWorker":28,"./stream/StreamHelper":29,"./utf8":31}],36:[function(e,l,t){(function(t){"use strict";var r,n,e=t.MutationObserver||t.WebKitMutationObserver;if(e){var i=0,s=new e(u),a=t.document.createTextNode("");s.observe(a,{characterData:!0}),r=function(){a.data=i=++i%2}}else if(t.setImmediate||void 0===t.MessageChannel)r="document"in t&&"onreadystatechange"in t.document.createElement("script")?function(){var e=t.document.createElement("script");e.onreadystatechange=function(){u(),e.onreadystatechange=null,e.parentNode.removeChild(e),e=null},t.document.documentElement.appendChild(e)}:function(){setTimeout(u,0)};else{var o=new t.MessageChannel;o.port1.onmessage=u,r=function(){o.port2.postMessage(0)}}var h=[];function u(){var e,t;n=!0;for(var r=h.length;r;){for(t=h,h=[],e=-1;++e<r;)t[e]();r=h.length}n=!1}l.exports=function(e){1!==h.push(e)||n||r()}}).call(this,"undefined"!=typeof global?global:"undefined"!=typeof self?self:"undefined"!=typeof window?window:{})},{}],37:[function(e,t,r){"use strict";var i=e("immediate");function u(){}var l={},s=["REJECTED"],a=["FULFILLED"],n=["PENDING"];function o(e){if("function"!=typeof e)throw new TypeError("resolver must be a function");this.state=n,this.queue=[],this.outcome=void 0,e!==u&&d(this,e)}function h(e,t,r){this.promise=e,"function"==typeof t&&(this.onFulfilled=t,this.callFulfilled=this.otherCallFulfilled),"function"==typeof r&&(this.onRejected=r,this.callRejected=this.otherCallRejected)}function f(t,r,n){i(function(){var e;try{e=r(n)}catch(e){return l.reject(t,e)}e===t?l.reject(t,new TypeError("Cannot resolve promise with itself")):l.resolve(t,e)})}function c(e){var t=e&&e.then;if(e&&("object"==typeof e||"function"==typeof e)&&"function"==typeof t)return function(){t.apply(e,arguments)}}function d(t,e){var r=!1;function n(e){r||(r=!0,l.reject(t,e))}function i(e){r||(r=!0,l.resolve(t,e))}var s=p(function(){e(i,n)});"error"===s.status&&n(s.value)}function p(e,t){var r={};try{r.value=e(t),r.status="success"}catch(e){r.status="error",r.value=e}return r}(t.exports=o).prototype.finally=function(t){if("function"!=typeof t)return this;var r=this.constructor;return this.then(function(e){return r.resolve(t()).then(function(){return e})},function(e){return r.resolve(t()).then(function(){throw e})})},o.prototype.catch=function(e){return this.then(null,e)},o.prototype.then=function(e,t){if("function"!=typeof e&&this.state===a||"function"!=typeof t&&this.state===s)return this;var r=new this.constructor(u);this.state!==n?f(r,this.state===a?e:t,this.outcome):this.queue.push(new h(r,e,t));return r},h.prototype.callFulfilled=function(e){l.resolve(this.promise,e)},h.prototype.otherCallFulfilled=function(e){f(this.promise,this.onFulfilled,e)},h.prototype.callRejected=function(e){l.reject(this.promise,e)},h.prototype.otherCallRejected=function(e){f(this.promise,this.onRejected,e)},l.resolve=function(e,t){var r=p(c,t);if("error"===r.status)return l.reject(e,r.value);var n=r.value;if(n)d(e,n);else{e.state=a,e.outcome=t;for(var i=-1,s=e.queue.length;++i<s;)e.queue[i].callFulfilled(t)}return e},l.reject=function(e,t){e.state=s,e.outcome=t;for(var r=-1,n=e.queue.length;++r<n;)e.queue[r].callRejected(t);return e},o.resolve=function(e){if(e instanceof this)return e;return l.resolve(new this(u),e)},o.reject=function(e){var t=new this(u);return l.reject(t,e)},o.all=function(e){var r=this;if("[object Array]"!==Object.prototype.toString.call(e))return this.reject(new TypeError("must be an array"));var n=e.length,i=!1;if(!n)return this.resolve([]);var s=new Array(n),a=0,t=-1,o=new this(u);for(;++t<n;)h(e[t],t);return o;function h(e,t){r.resolve(e).then(function(e){s[t]=e,++a!==n||i||(i=!0,l.resolve(o,s))},function(e){i||(i=!0,l.reject(o,e))})}},o.race=function(e){var t=this;if("[object Array]"!==Object.prototype.toString.call(e))return this.reject(new TypeError("must be an array"));var r=e.length,n=!1;if(!r)return this.resolve([]);var i=-1,s=new this(u);for(;++i<r;)a=e[i],t.resolve(a).then(function(e){n||(n=!0,l.resolve(s,e))},function(e){n||(n=!0,l.reject(s,e))});var a;return s}},{immediate:36}],38:[function(e,t,r){"use strict";var n={};(0,e("./lib/utils/common").assign)(n,e("./lib/deflate"),e("./lib/inflate"),e("./lib/zlib/constants")),t.exports=n},{"./lib/deflate":39,"./lib/inflate":40,"./lib/utils/common":41,"./lib/zlib/constants":44}],39:[function(e,t,r){"use strict";var a=e("./zlib/deflate"),o=e("./utils/common"),h=e("./utils/strings"),i=e("./zlib/messages"),s=e("./zlib/zstream"),u=Object.prototype.toString,l=0,f=-1,c=0,d=8;function p(e){if(!(this instanceof p))return new p(e);this.options=o.assign({level:f,method:d,chunkSize:16384,windowBits:15,memLevel:8,strategy:c,to:""},e||{});var t=this.options;t.raw&&0<t.windowBits?t.windowBits=-t.windowBits:t.gzip&&0<t.windowBits&&t.windowBits<16&&(t.windowBits+=16),this.err=0,this.msg="",this.ended=!1,this.chunks=[],this.strm=new s,this.strm.avail_out=0;var r=a.deflateInit2(this.strm,t.level,t.method,t.windowBits,t.memLevel,t.strategy);if(r!==l)throw new Error(i[r]);if(t.header&&a.deflateSetHeader(this.strm,t.header),t.dictionary){var n;if(n="string"==typeof t.dictionary?h.string2buf(t.dictionary):"[object ArrayBuffer]"===u.call(t.dictionary)?new Uint8Array(t.dictionary):t.dictionary,(r=a.deflateSetDictionary(this.strm,n))!==l)throw new Error(i[r]);this._dict_set=!0}}function n(e,t){var r=new p(t);if(r.push(e,!0),r.err)throw r.msg||i[r.err];return r.result}p.prototype.push=function(e,t){var r,n,i=this.strm,s=this.options.chunkSize;if(this.ended)return!1;n=t===~~t?t:!0===t?4:0,"string"==typeof e?i.input=h.string2buf(e):"[object ArrayBuffer]"===u.call(e)?i.input=new Uint8Array(e):i.input=e,i.next_in=0,i.avail_in=i.input.length;do{if(0===i.avail_out&&(i.output=new o.Buf8(s),i.next_out=0,i.avail_out=s),1!==(r=a.deflate(i,n))&&r!==l)return this.onEnd(r),!(this.ended=!0);0!==i.avail_out&&(0!==i.avail_in||4!==n&&2!==n)||("string"===this.options.to?this.onData(h.buf2binstring(o.shrinkBuf(i.output,i.next_out))):this.onData(o.shrinkBuf(i.output,i.next_out)))}while((0<i.avail_in||0===i.avail_out)&&1!==r);return 4===n?(r=a.deflateEnd(this.strm),this.onEnd(r),this.ended=!0,r===l):2!==n||(this.onEnd(l),!(i.avail_out=0))},p.prototype.onData=function(e){this.chunks.push(e)},p.prototype.onEnd=function(e){e===l&&("string"===this.options.to?this.result=this.chunks.join(""):this.result=o.flattenChunks(this.chunks)),this.chunks=[],this.err=e,this.msg=this.strm.msg},r.Deflate=p,r.deflate=n,r.deflateRaw=function(e,t){return(t=t||{}).raw=!0,n(e,t)},r.gzip=function(e,t){return(t=t||{}).gzip=!0,n(e,t)}},{"./utils/common":41,"./utils/strings":42,"./zlib/deflate":46,"./zlib/messages":51,"./zlib/zstream":53}],40:[function(e,t,r){"use strict";var c=e("./zlib/inflate"),d=e("./utils/common"),p=e("./utils/strings"),m=e("./zlib/constants"),n=e("./zlib/messages"),i=e("./zlib/zstream"),s=e("./zlib/gzheader"),_=Object.prototype.toString;function a(e){if(!(this instanceof a))return new a(e);this.options=d.assign({chunkSize:16384,windowBits:0,to:""},e||{});var t=this.options;t.raw&&0<=t.windowBits&&t.windowBits<16&&(t.windowBits=-t.windowBits,0===t.windowBits&&(t.windowBits=-15)),!(0<=t.windowBits&&t.windowBits<16)||e&&e.windowBits||(t.windowBits+=32),15<t.windowBits&&t.windowBits<48&&0==(15&t.windowBits)&&(t.windowBits|=15),this.err=0,this.msg="",this.ended=!1,this.chunks=[],this.strm=new i,this.strm.avail_out=0;var r=c.inflateInit2(this.strm,t.windowBits);if(r!==m.Z_OK)throw new Error(n[r]);this.header=new s,c.inflateGetHeader(this.strm,this.header)}function o(e,t){var r=new a(t);if(r.push(e,!0),r.err)throw r.msg||n[r.err];return r.result}a.prototype.push=function(e,t){var r,n,i,s,a,o,h=this.strm,u=this.options.chunkSize,l=this.options.dictionary,f=!1;if(this.ended)return!1;n=t===~~t?t:!0===t?m.Z_FINISH:m.Z_NO_FLUSH,"string"==typeof e?h.input=p.binstring2buf(e):"[object ArrayBuffer]"===_.call(e)?h.input=new Uint8Array(e):h.input=e,h.next_in=0,h.avail_in=h.input.length;do{if(0===h.avail_out&&(h.output=new d.Buf8(u),h.next_out=0,h.avail_out=u),(r=c.inflate(h,m.Z_NO_FLUSH))===m.Z_NEED_DICT&&l&&(o="string"==typeof l?p.string2buf(l):"[object ArrayBuffer]"===_.call(l)?new Uint8Array(l):l,r=c.inflateSetDictionary(this.strm,o)),r===m.Z_BUF_ERROR&&!0===f&&(r=m.Z_OK,f=!1),r!==m.Z_STREAM_END&&r!==m.Z_OK)return this.onEnd(r),!(this.ended=!0);h.next_out&&(0!==h.avail_out&&r!==m.Z_STREAM_END&&(0!==h.avail_in||n!==m.Z_FINISH&&n!==m.Z_SYNC_FLUSH)||("string"===this.options.to?(i=p.utf8border(h.output,h.next_out),s=h.next_out-i,a=p.buf2string(h.output,i),h.next_out=s,h.avail_out=u-s,s&&d.arraySet(h.output,h.output,i,s,0),this.onData(a)):this.onData(d.shrinkBuf(h.output,h.next_out)))),0===h.avail_in&&0===h.avail_out&&(f=!0)}while((0<h.avail_in||0===h.avail_out)&&r!==m.Z_STREAM_END);return r===m.Z_STREAM_END&&(n=m.Z_FINISH),n===m.Z_FINISH?(r=c.inflateEnd(this.strm),this.onEnd(r),this.ended=!0,r===m.Z_OK):n!==m.Z_SYNC_FLUSH||(this.onEnd(m.Z_OK),!(h.avail_out=0))},a.prototype.onData=function(e){this.chunks.push(e)},a.prototype.onEnd=function(e){e===m.Z_OK&&("string"===this.options.to?this.result=this.chunks.join(""):this.result=d.flattenChunks(this.chunks)),this.chunks=[],this.err=e,this.msg=this.strm.msg},r.Inflate=a,r.inflate=o,r.inflateRaw=function(e,t){return(t=t||{}).raw=!0,o(e,t)},r.ungzip=o},{"./utils/common":41,"./utils/strings":42,"./zlib/constants":44,"./zlib/gzheader":47,"./zlib/inflate":49,"./zlib/messages":51,"./zlib/zstream":53}],41:[function(e,t,r){"use strict";var n="undefined"!=typeof Uint8Array&&"undefined"!=typeof Uint16Array&&"undefined"!=typeof Int32Array;r.assign=function(e){for(var t=Array.prototype.slice.call(arguments,1);t.length;){var r=t.shift();if(r){if("object"!=typeof r)throw new TypeError(r+"must be non-object");for(var n in r)r.hasOwnProperty(n)&&(e[n]=r[n])}}return e},r.shrinkBuf=function(e,t){return e.length===t?e:e.subarray?e.subarray(0,t):(e.length=t,e)};var i={arraySet:function(e,t,r,n,i){if(t.subarray&&e.subarray)e.set(t.subarray(r,r+n),i);else for(var s=0;s<n;s++)e[i+s]=t[r+s]},flattenChunks:function(e){var t,r,n,i,s,a;for(t=n=0,r=e.length;t<r;t++)n+=e[t].length;for(a=new Uint8Array(n),t=i=0,r=e.length;t<r;t++)s=e[t],a.set(s,i),i+=s.length;return a}},s={arraySet:function(e,t,r,n,i){for(var s=0;s<n;s++)e[i+s]=t[r+s]},flattenChunks:function(e){return[].concat.apply([],e)}};r.setTyped=function(e){e?(r.Buf8=Uint8Array,r.Buf16=Uint16Array,r.Buf32=Int32Array,r.assign(r,i)):(r.Buf8=Array,r.Buf16=Array,r.Buf32=Array,r.assign(r,s))},r.setTyped(n)},{}],42:[function(e,t,r){"use strict";var h=e("./common"),i=!0,s=!0;try{String.fromCharCode.apply(null,[0])}catch(e){i=!1}try{String.fromCharCode.apply(null,new Uint8Array(1))}catch(e){s=!1}for(var u=new h.Buf8(256),n=0;n<256;n++)u[n]=252<=n?6:248<=n?5:240<=n?4:224<=n?3:192<=n?2:1;function l(e,t){if(t<65537&&(e.subarray&&s||!e.subarray&&i))return String.fromCharCode.apply(null,h.shrinkBuf(e,t));for(var r="",n=0;n<t;n++)r+=String.fromCharCode(e[n]);return r}u[254]=u[254]=1,r.string2buf=function(e){var t,r,n,i,s,a=e.length,o=0;for(i=0;i<a;i++)55296==(64512&(r=e.charCodeAt(i)))&&i+1<a&&56320==(64512&(n=e.charCodeAt(i+1)))&&(r=65536+(r-55296<<10)+(n-56320),i++),o+=r<128?1:r<2048?2:r<65536?3:4;for(t=new h.Buf8(o),i=s=0;s<o;i++)55296==(64512&(r=e.charCodeAt(i)))&&i+1<a&&56320==(64512&(n=e.charCodeAt(i+1)))&&(r=65536+(r-55296<<10)+(n-56320),i++),r<128?t[s++]=r:(r<2048?t[s++]=192|r>>>6:(r<65536?t[s++]=224|r>>>12:(t[s++]=240|r>>>18,t[s++]=128|r>>>12&63),t[s++]=128|r>>>6&63),t[s++]=128|63&r);return t},r.buf2binstring=function(e){return l(e,e.length)},r.binstring2buf=function(e){for(var t=new h.Buf8(e.length),r=0,n=t.length;r<n;r++)t[r]=e.charCodeAt(r);return t},r.buf2string=function(e,t){var r,n,i,s,a=t||e.length,o=new Array(2*a);for(r=n=0;r<a;)if((i=e[r++])<128)o[n++]=i;else if(4<(s=u[i]))o[n++]=65533,r+=s-1;else{for(i&=2===s?31:3===s?15:7;1<s&&r<a;)i=i<<6|63&e[r++],s--;1<s?o[n++]=65533:i<65536?o[n++]=i:(i-=65536,o[n++]=55296|i>>10&1023,o[n++]=56320|1023&i)}return l(o,n)},r.utf8border=function(e,t){var r;for((t=t||e.length)>e.length&&(t=e.length),r=t-1;0<=r&&128==(192&e[r]);)r--;return r<0?t:0===r?t:r+u[e[r]]>t?r:t}},{"./common":41}],43:[function(e,t,r){"use strict";t.exports=function(e,t,r,n){for(var i=65535&e|0,s=e>>>16&65535|0,a=0;0!==r;){for(r-=a=2e3<r?2e3:r;s=s+(i=i+t[n++]|0)|0,--a;);i%=65521,s%=65521}return i|s<<16|0}},{}],44:[function(e,t,r){"use strict";t.exports={Z_NO_FLUSH:0,Z_PARTIAL_FLUSH:1,Z_SYNC_FLUSH:2,Z_FULL_FLUSH:3,Z_FINISH:4,Z_BLOCK:5,Z_TREES:6,Z_OK:0,Z_STREAM_END:1,Z_NEED_DICT:2,Z_ERRNO:-1,Z_STREAM_ERROR:-2,Z_DATA_ERROR:-3,Z_BUF_ERROR:-5,Z_NO_COMPRESSION:0,Z_BEST_SPEED:1,Z_BEST_COMPRESSION:9,Z_DEFAULT_COMPRESSION:-1,Z_FILTERED:1,Z_HUFFMAN_ONLY:2,Z_RLE:3,Z_FIXED:4,Z_DEFAULT_STRATEGY:0,Z_BINARY:0,Z_TEXT:1,Z_UNKNOWN:2,Z_DEFLATED:8}},{}],45:[function(e,t,r){"use strict";var o=function(){for(var e,t=[],r=0;r<256;r++){e=r;for(var n=0;n<8;n++)e=1&e?3988292384^e>>>1:e>>>1;t[r]=e}return t}();t.exports=function(e,t,r,n){var i=o,s=n+r;e^=-1;for(var a=n;a<s;a++)e=e>>>8^i[255&(e^t[a])];return-1^e}},{}],46:[function(e,t,r){"use strict";var h,c=e("../utils/common"),u=e("./trees"),d=e("./adler32"),p=e("./crc32"),n=e("./messages"),l=0,f=4,m=0,_=-2,g=-1,b=4,i=2,v=8,y=9,s=286,a=30,o=19,w=2*s+1,k=15,x=3,S=258,z=S+x+1,C=42,E=113,A=1,I=2,O=3,B=4;function R(e,t){return e.msg=n[t],t}function T(e){return(e<<1)-(4<e?9:0)}function D(e){for(var t=e.length;0<=--t;)e[t]=0}function F(e){var t=e.state,r=t.pending;r>e.avail_out&&(r=e.avail_out),0!==r&&(c.arraySet(e.output,t.pending_buf,t.pending_out,r,e.next_out),e.next_out+=r,t.pending_out+=r,e.total_out+=r,e.avail_out-=r,t.pending-=r,0===t.pending&&(t.pending_out=0))}function N(e,t){u._tr_flush_block(e,0<=e.block_start?e.block_start:-1,e.strstart-e.block_start,t),e.block_start=e.strstart,F(e.strm)}function U(e,t){e.pending_buf[e.pending++]=t}function P(e,t){e.pending_buf[e.pending++]=t>>>8&255,e.pending_buf[e.pending++]=255&t}function L(e,t){var r,n,i=e.max_chain_length,s=e.strstart,a=e.prev_length,o=e.nice_match,h=e.strstart>e.w_size-z?e.strstart-(e.w_size-z):0,u=e.window,l=e.w_mask,f=e.prev,c=e.strstart+S,d=u[s+a-1],p=u[s+a];e.prev_length>=e.good_match&&(i>>=2),o>e.lookahead&&(o=e.lookahead);do{if(u[(r=t)+a]===p&&u[r+a-1]===d&&u[r]===u[s]&&u[++r]===u[s+1]){s+=2,r++;do{}while(u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&u[++s]===u[++r]&&s<c);if(n=S-(c-s),s=c-S,a<n){if(e.match_start=t,o<=(a=n))break;d=u[s+a-1],p=u[s+a]}}}while((t=f[t&l])>h&&0!=--i);return a<=e.lookahead?a:e.lookahead}function j(e){var t,r,n,i,s,a,o,h,u,l,f=e.w_size;do{if(i=e.window_size-e.lookahead-e.strstart,e.strstart>=f+(f-z)){for(c.arraySet(e.window,e.window,f,f,0),e.match_start-=f,e.strstart-=f,e.block_start-=f,t=r=e.hash_size;n=e.head[--t],e.head[t]=f<=n?n-f:0,--r;);for(t=r=f;n=e.prev[--t],e.prev[t]=f<=n?n-f:0,--r;);i+=f}if(0===e.strm.avail_in)break;if(a=e.strm,o=e.window,h=e.strstart+e.lookahead,u=i,l=void 0,l=a.avail_in,u<l&&(l=u),r=0===l?0:(a.avail_in-=l,c.arraySet(o,a.input,a.next_in,l,h),1===a.state.wrap?a.adler=d(a.adler,o,l,h):2===a.state.wrap&&(a.adler=p(a.adler,o,l,h)),a.next_in+=l,a.total_in+=l,l),e.lookahead+=r,e.lookahead+e.insert>=x)for(s=e.strstart-e.insert,e.ins_h=e.window[s],e.ins_h=(e.ins_h<<e.hash_shift^e.window[s+1])&e.hash_mask;e.insert&&(e.ins_h=(e.ins_h<<e.hash_shift^e.window[s+x-1])&e.hash_mask,e.prev[s&e.w_mask]=e.head[e.ins_h],e.head[e.ins_h]=s,s++,e.insert--,!(e.lookahead+e.insert<x)););}while(e.lookahead<z&&0!==e.strm.avail_in)}function Z(e,t){for(var r,n;;){if(e.lookahead<z){if(j(e),e.lookahead<z&&t===l)return A;if(0===e.lookahead)break}if(r=0,e.lookahead>=x&&(e.ins_h=(e.ins_h<<e.hash_shift^e.window[e.strstart+x-1])&e.hash_mask,r=e.prev[e.strstart&e.w_mask]=e.head[e.ins_h],e.head[e.ins_h]=e.strstart),0!==r&&e.strstart-r<=e.w_size-z&&(e.match_length=L(e,r)),e.match_length>=x)if(n=u._tr_tally(e,e.strstart-e.match_start,e.match_length-x),e.lookahead-=e.match_length,e.match_length<=e.max_lazy_match&&e.lookahead>=x){for(e.match_length--;e.strstart++,e.ins_h=(e.ins_h<<e.hash_shift^e.window[e.strstart+x-1])&e.hash_mask,r=e.prev[e.strstart&e.w_mask]=e.head[e.ins_h],e.head[e.ins_h]=e.strstart,0!=--e.match_length;);e.strstart++}else e.strstart+=e.match_length,e.match_length=0,e.ins_h=e.window[e.strstart],e.ins_h=(e.ins_h<<e.hash_shift^e.window[e.strstart+1])&e.hash_mask;else n=u._tr_tally(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++;if(n&&(N(e,!1),0===e.strm.avail_out))return A}return e.insert=e.strstart<x-1?e.strstart:x-1,t===f?(N(e,!0),0===e.strm.avail_out?O:B):e.last_lit&&(N(e,!1),0===e.strm.avail_out)?A:I}function W(e,t){for(var r,n,i;;){if(e.lookahead<z){if(j(e),e.lookahead<z&&t===l)return A;if(0===e.lookahead)break}if(r=0,e.lookahead>=x&&(e.ins_h=(e.ins_h<<e.hash_shift^e.window[e.strstart+x-1])&e.hash_mask,r=e.prev[e.strstart&e.w_mask]=e.head[e.ins_h],e.head[e.ins_h]=e.strstart),e.prev_length=e.match_length,e.prev_match=e.match_start,e.match_length=x-1,0!==r&&e.prev_length<e.max_lazy_match&&e.strstart-r<=e.w_size-z&&(e.match_length=L(e,r),e.match_length<=5&&(1===e.strategy||e.match_length===x&&4096<e.strstart-e.match_start)&&(e.match_length=x-1)),e.prev_length>=x&&e.match_length<=e.prev_length){for(i=e.strstart+e.lookahead-x,n=u._tr_tally(e,e.strstart-1-e.prev_match,e.prev_length-x),e.lookahead-=e.prev_length-1,e.prev_length-=2;++e.strstart<=i&&(e.ins_h=(e.ins_h<<e.hash_shift^e.window[e.strstart+x-1])&e.hash_mask,r=e.prev[e.strstart&e.w_mask]=e.head[e.ins_h],e.head[e.ins_h]=e.strstart),0!=--e.prev_length;);if(e.match_available=0,e.match_length=x-1,e.strstart++,n&&(N(e,!1),0===e.strm.avail_out))return A}else if(e.match_available){if((n=u._tr_tally(e,0,e.window[e.strstart-1]))&&N(e,!1),e.strstart++,e.lookahead--,0===e.strm.avail_out)return A}else e.match_available=1,e.strstart++,e.lookahead--}return e.match_available&&(n=u._tr_tally(e,0,e.window[e.strstart-1]),e.match_available=0),e.insert=e.strstart<x-1?e.strstart:x-1,t===f?(N(e,!0),0===e.strm.avail_out?O:B):e.last_lit&&(N(e,!1),0===e.strm.avail_out)?A:I}function M(e,t,r,n,i){this.good_length=e,this.max_lazy=t,this.nice_length=r,this.max_chain=n,this.func=i}function H(){this.strm=null,this.status=0,this.pending_buf=null,this.pending_buf_size=0,this.pending_out=0,this.pending=0,this.wrap=0,this.gzhead=null,this.gzindex=0,this.method=v,this.last_flush=-1,this.w_size=0,this.w_bits=0,this.w_mask=0,this.window=null,this.window_size=0,this.prev=null,this.head=null,this.ins_h=0,this.hash_size=0,this.hash_bits=0,this.hash_mask=0,this.hash_shift=0,this.block_start=0,this.match_length=0,this.prev_match=0,this.match_available=0,this.strstart=0,this.match_start=0,this.lookahead=0,this.prev_length=0,this.max_chain_length=0,this.max_lazy_match=0,this.level=0,this.strategy=0,this.good_match=0,this.nice_match=0,this.dyn_ltree=new c.Buf16(2*w),this.dyn_dtree=new c.Buf16(2*(2*a+1)),this.bl_tree=new c.Buf16(2*(2*o+1)),D(this.dyn_ltree),D(this.dyn_dtree),D(this.bl_tree),this.l_desc=null,this.d_desc=null,this.bl_desc=null,this.bl_count=new c.Buf16(k+1),this.heap=new c.Buf16(2*s+1),D(this.heap),this.heap_len=0,this.heap_max=0,this.depth=new c.Buf16(2*s+1),D(this.depth),this.l_buf=0,this.lit_bufsize=0,this.last_lit=0,this.d_buf=0,this.opt_len=0,this.static_len=0,this.matches=0,this.insert=0,this.bi_buf=0,this.bi_valid=0}function G(e){var t;return e&&e.state?(e.total_in=e.total_out=0,e.data_type=i,(t=e.state).pending=0,t.pending_out=0,t.wrap<0&&(t.wrap=-t.wrap),t.status=t.wrap?C:E,e.adler=2===t.wrap?0:1,t.last_flush=l,u._tr_init(t),m):R(e,_)}function K(e){var t=G(e);return t===m&&function(e){e.window_size=2*e.w_size,D(e.head),e.max_lazy_match=h[e.level].max_lazy,e.good_match=h[e.level].good_length,e.nice_match=h[e.level].nice_length,e.max_chain_length=h[e.level].max_chain,e.strstart=0,e.block_start=0,e.lookahead=0,e.insert=0,e.match_length=e.prev_length=x-1,e.match_available=0,e.ins_h=0}(e.state),t}function Y(e,t,r,n,i,s){if(!e)return _;var a=1;if(t===g&&(t=6),n<0?(a=0,n=-n):15<n&&(a=2,n-=16),i<1||y<i||r!==v||n<8||15<n||t<0||9<t||s<0||b<s)return R(e,_);8===n&&(n=9);var o=new H;return(e.state=o).strm=e,o.wrap=a,o.gzhead=null,o.w_bits=n,o.w_size=1<<o.w_bits,o.w_mask=o.w_size-1,o.hash_bits=i+7,o.hash_size=1<<o.hash_bits,o.hash_mask=o.hash_size-1,o.hash_shift=~~((o.hash_bits+x-1)/x),o.window=new c.Buf8(2*o.w_size),o.head=new c.Buf16(o.hash_size),o.prev=new c.Buf16(o.w_size),o.lit_bufsize=1<<i+6,o.pending_buf_size=4*o.lit_bufsize,o.pending_buf=new c.Buf8(o.pending_buf_size),o.d_buf=1*o.lit_bufsize,o.l_buf=3*o.lit_bufsize,o.level=t,o.strategy=s,o.method=r,K(e)}h=[new M(0,0,0,0,function(e,t){var r=65535;for(r>e.pending_buf_size-5&&(r=e.pending_buf_size-5);;){if(e.lookahead<=1){if(j(e),0===e.lookahead&&t===l)return A;if(0===e.lookahead)break}e.strstart+=e.lookahead,e.lookahead=0;var n=e.block_start+r;if((0===e.strstart||e.strstart>=n)&&(e.lookahead=e.strstart-n,e.strstart=n,N(e,!1),0===e.strm.avail_out))return A;if(e.strstart-e.block_start>=e.w_size-z&&(N(e,!1),0===e.strm.avail_out))return A}return e.insert=0,t===f?(N(e,!0),0===e.strm.avail_out?O:B):(e.strstart>e.block_start&&(N(e,!1),e.strm.avail_out),A)}),new M(4,4,8,4,Z),new M(4,5,16,8,Z),new M(4,6,32,32,Z),new M(4,4,16,16,W),new M(8,16,32,32,W),new M(8,16,128,128,W),new M(8,32,128,256,W),new M(32,128,258,1024,W),new M(32,258,258,4096,W)],r.deflateInit=function(e,t){return Y(e,t,v,15,8,0)},r.deflateInit2=Y,r.deflateReset=K,r.deflateResetKeep=G,r.deflateSetHeader=function(e,t){return e&&e.state?2!==e.state.wrap?_:(e.state.gzhead=t,m):_},r.deflate=function(e,t){var r,n,i,s;if(!e||!e.state||5<t||t<0)return e?R(e,_):_;if(n=e.state,!e.output||!e.input&&0!==e.avail_in||666===n.status&&t!==f)return R(e,0===e.avail_out?-5:_);if(n.strm=e,r=n.last_flush,n.last_flush=t,n.status===C)if(2===n.wrap)e.adler=0,U(n,31),U(n,139),U(n,8),n.gzhead?(U(n,(n.gzhead.text?1:0)+(n.gzhead.hcrc?2:0)+(n.gzhead.extra?4:0)+(n.gzhead.name?8:0)+(n.gzhead.comment?16:0)),U(n,255&n.gzhead.time),U(n,n.gzhead.time>>8&255),U(n,n.gzhead.time>>16&255),U(n,n.gzhead.time>>24&255),U(n,9===n.level?2:2<=n.strategy||n.level<2?4:0),U(n,255&n.gzhead.os),n.gzhead.extra&&n.gzhead.extra.length&&(U(n,255&n.gzhead.extra.length),U(n,n.gzhead.extra.length>>8&255)),n.gzhead.hcrc&&(e.adler=p(e.adler,n.pending_buf,n.pending,0)),n.gzindex=0,n.status=69):(U(n,0),U(n,0),U(n,0),U(n,0),U(n,0),U(n,9===n.level?2:2<=n.strategy||n.level<2?4:0),U(n,3),n.status=E);else{var a=v+(n.w_bits-8<<4)<<8;a|=(2<=n.strategy||n.level<2?0:n.level<6?1:6===n.level?2:3)<<6,0!==n.strstart&&(a|=32),a+=31-a%31,n.status=E,P(n,a),0!==n.strstart&&(P(n,e.adler>>>16),P(n,65535&e.adler)),e.adler=1}if(69===n.status)if(n.gzhead.extra){for(i=n.pending;n.gzindex<(65535&n.gzhead.extra.length)&&(n.pending!==n.pending_buf_size||(n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),F(e),i=n.pending,n.pending!==n.pending_buf_size));)U(n,255&n.gzhead.extra[n.gzindex]),n.gzindex++;n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),n.gzindex===n.gzhead.extra.length&&(n.gzindex=0,n.status=73)}else n.status=73;if(73===n.status)if(n.gzhead.name){i=n.pending;do{if(n.pending===n.pending_buf_size&&(n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),F(e),i=n.pending,n.pending===n.pending_buf_size)){s=1;break}s=n.gzindex<n.gzhead.name.length?255&n.gzhead.name.charCodeAt(n.gzindex++):0,U(n,s)}while(0!==s);n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),0===s&&(n.gzindex=0,n.status=91)}else n.status=91;if(91===n.status)if(n.gzhead.comment){i=n.pending;do{if(n.pending===n.pending_buf_size&&(n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),F(e),i=n.pending,n.pending===n.pending_buf_size)){s=1;break}s=n.gzindex<n.gzhead.comment.length?255&n.gzhead.comment.charCodeAt(n.gzindex++):0,U(n,s)}while(0!==s);n.gzhead.hcrc&&n.pending>i&&(e.adler=p(e.adler,n.pending_buf,n.pending-i,i)),0===s&&(n.status=103)}else n.status=103;if(103===n.status&&(n.gzhead.hcrc?(n.pending+2>n.pending_buf_size&&F(e),n.pending+2<=n.pending_buf_size&&(U(n,255&e.adler),U(n,e.adler>>8&255),e.adler=0,n.status=E)):n.status=E),0!==n.pending){if(F(e),0===e.avail_out)return n.last_flush=-1,m}else if(0===e.avail_in&&T(t)<=T(r)&&t!==f)return R(e,-5);if(666===n.status&&0!==e.avail_in)return R(e,-5);if(0!==e.avail_in||0!==n.lookahead||t!==l&&666!==n.status){var o=2===n.strategy?function(e,t){for(var r;;){if(0===e.lookahead&&(j(e),0===e.lookahead)){if(t===l)return A;break}if(e.match_length=0,r=u._tr_tally(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++,r&&(N(e,!1),0===e.strm.avail_out))return A}return e.insert=0,t===f?(N(e,!0),0===e.strm.avail_out?O:B):e.last_lit&&(N(e,!1),0===e.strm.avail_out)?A:I}(n,t):3===n.strategy?function(e,t){for(var r,n,i,s,a=e.window;;){if(e.lookahead<=S){if(j(e),e.lookahead<=S&&t===l)return A;if(0===e.lookahead)break}if(e.match_length=0,e.lookahead>=x&&0<e.strstart&&(n=a[i=e.strstart-1])===a[++i]&&n===a[++i]&&n===a[++i]){s=e.strstart+S;do{}while(n===a[++i]&&n===a[++i]&&n===a[++i]&&n===a[++i]&&n===a[++i]&&n===a[++i]&&n===a[++i]&&n===a[++i]&&i<s);e.match_length=S-(s-i),e.match_length>e.lookahead&&(e.match_length=e.lookahead)}if(e.match_length>=x?(r=u._tr_tally(e,1,e.match_length-x),e.lookahead-=e.match_length,e.strstart+=e.match_length,e.match_length=0):(r=u._tr_tally(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++),r&&(N(e,!1),0===e.strm.avail_out))return A}return e.insert=0,t===f?(N(e,!0),0===e.strm.avail_out?O:B):e.last_lit&&(N(e,!1),0===e.strm.avail_out)?A:I}(n,t):h[n.level].func(n,t);if(o!==O&&o!==B||(n.status=666),o===A||o===O)return 0===e.avail_out&&(n.last_flush=-1),m;if(o===I&&(1===t?u._tr_align(n):5!==t&&(u._tr_stored_block(n,0,0,!1),3===t&&(D(n.head),0===n.lookahead&&(n.strstart=0,n.block_start=0,n.insert=0))),F(e),0===e.avail_out))return n.last_flush=-1,m}return t!==f?m:n.wrap<=0?1:(2===n.wrap?(U(n,255&e.adler),U(n,e.adler>>8&255),U(n,e.adler>>16&255),U(n,e.adler>>24&255),U(n,255&e.total_in),U(n,e.total_in>>8&255),U(n,e.total_in>>16&255),U(n,e.total_in>>24&255)):(P(n,e.adler>>>16),P(n,65535&e.adler)),F(e),0<n.wrap&&(n.wrap=-n.wrap),0!==n.pending?m:1)},r.deflateEnd=function(e){var t;return e&&e.state?(t=e.state.status)!==C&&69!==t&&73!==t&&91!==t&&103!==t&&t!==E&&666!==t?R(e,_):(e.state=null,t===E?R(e,-3):m):_},r.deflateSetDictionary=function(e,t){var r,n,i,s,a,o,h,u,l=t.length;if(!e||!e.state)return _;if(2===(s=(r=e.state).wrap)||1===s&&r.status!==C||r.lookahead)return _;for(1===s&&(e.adler=d(e.adler,t,l,0)),r.wrap=0,l>=r.w_size&&(0===s&&(D(r.head),r.strstart=0,r.block_start=0,r.insert=0),u=new c.Buf8(r.w_size),c.arraySet(u,t,l-r.w_size,r.w_size,0),t=u,l=r.w_size),a=e.avail_in,o=e.next_in,h=e.input,e.avail_in=l,e.next_in=0,e.input=t,j(r);r.lookahead>=x;){for(n=r.strstart,i=r.lookahead-(x-1);r.ins_h=(r.ins_h<<r.hash_shift^r.window[n+x-1])&r.hash_mask,r.prev[n&r.w_mask]=r.head[r.ins_h],r.head[r.ins_h]=n,n++,--i;);r.strstart=n,r.lookahead=x-1,j(r)}return r.strstart+=r.lookahead,r.block_start=r.strstart,r.insert=r.lookahead,r.lookahead=0,r.match_length=r.prev_length=x-1,r.match_available=0,e.next_in=o,e.input=h,e.avail_in=a,r.wrap=s,m},r.deflateInfo="pako deflate (from Nodeca project)"},{"../utils/common":41,"./adler32":43,"./crc32":45,"./messages":51,"./trees":52}],47:[function(e,t,r){"use strict";t.exports=function(){this.text=0,this.time=0,this.xflags=0,this.os=0,this.extra=null,this.extra_len=0,this.name="",this.comment="",this.hcrc=0,this.done=!1}},{}],48:[function(e,t,r){"use strict";t.exports=function(e,t){var r,n,i,s,a,o,h,u,l,f,c,d,p,m,_,g,b,v,y,w,k,x,S,z,C;r=e.state,n=e.next_in,z=e.input,i=n+(e.avail_in-5),s=e.next_out,C=e.output,a=s-(t-e.avail_out),o=s+(e.avail_out-257),h=r.dmax,u=r.wsize,l=r.whave,f=r.wnext,c=r.window,d=r.hold,p=r.bits,m=r.lencode,_=r.distcode,g=(1<<r.lenbits)-1,b=(1<<r.distbits)-1;e:do{p<15&&(d+=z[n++]<<p,p+=8,d+=z[n++]<<p,p+=8),v=m[d&g];t:for(;;){if(d>>>=y=v>>>24,p-=y,0===(y=v>>>16&255))C[s++]=65535&v;else{if(!(16&y)){if(0==(64&y)){v=m[(65535&v)+(d&(1<<y)-1)];continue t}if(32&y){r.mode=12;break e}e.msg="invalid literal/length code",r.mode=30;break e}w=65535&v,(y&=15)&&(p<y&&(d+=z[n++]<<p,p+=8),w+=d&(1<<y)-1,d>>>=y,p-=y),p<15&&(d+=z[n++]<<p,p+=8,d+=z[n++]<<p,p+=8),v=_[d&b];r:for(;;){if(d>>>=y=v>>>24,p-=y,!(16&(y=v>>>16&255))){if(0==(64&y)){v=_[(65535&v)+(d&(1<<y)-1)];continue r}e.msg="invalid distance code",r.mode=30;break e}if(k=65535&v,p<(y&=15)&&(d+=z[n++]<<p,(p+=8)<y&&(d+=z[n++]<<p,p+=8)),h<(k+=d&(1<<y)-1)){e.msg="invalid distance too far back",r.mode=30;break e}if(d>>>=y,p-=y,(y=s-a)<k){if(l<(y=k-y)&&r.sane){e.msg="invalid distance too far back",r.mode=30;break e}if(S=c,(x=0)===f){if(x+=u-y,y<w){for(w-=y;C[s++]=c[x++],--y;);x=s-k,S=C}}else if(f<y){if(x+=u+f-y,(y-=f)<w){for(w-=y;C[s++]=c[x++],--y;);if(x=0,f<w){for(w-=y=f;C[s++]=c[x++],--y;);x=s-k,S=C}}}else if(x+=f-y,y<w){for(w-=y;C[s++]=c[x++],--y;);x=s-k,S=C}for(;2<w;)C[s++]=S[x++],C[s++]=S[x++],C[s++]=S[x++],w-=3;w&&(C[s++]=S[x++],1<w&&(C[s++]=S[x++]))}else{for(x=s-k;C[s++]=C[x++],C[s++]=C[x++],C[s++]=C[x++],2<(w-=3););w&&(C[s++]=C[x++],1<w&&(C[s++]=C[x++]))}break}}break}}while(n<i&&s<o);n-=w=p>>3,d&=(1<<(p-=w<<3))-1,e.next_in=n,e.next_out=s,e.avail_in=n<i?i-n+5:5-(n-i),e.avail_out=s<o?o-s+257:257-(s-o),r.hold=d,r.bits=p}},{}],49:[function(e,t,r){"use strict";var I=e("../utils/common"),O=e("./adler32"),B=e("./crc32"),R=e("./inffast"),T=e("./inftrees"),D=1,F=2,N=0,U=-2,P=1,n=852,i=592;function L(e){return(e>>>24&255)+(e>>>8&65280)+((65280&e)<<8)+((255&e)<<24)}function s(){this.mode=0,this.last=!1,this.wrap=0,this.havedict=!1,this.flags=0,this.dmax=0,this.check=0,this.total=0,this.head=null,this.wbits=0,this.wsize=0,this.whave=0,this.wnext=0,this.window=null,this.hold=0,this.bits=0,this.length=0,this.offset=0,this.extra=0,this.lencode=null,this.distcode=null,this.lenbits=0,this.distbits=0,this.ncode=0,this.nlen=0,this.ndist=0,this.have=0,this.next=null,this.lens=new I.Buf16(320),this.work=new I.Buf16(288),this.lendyn=null,this.distdyn=null,this.sane=0,this.back=0,this.was=0}function a(e){var t;return e&&e.state?(t=e.state,e.total_in=e.total_out=t.total=0,e.msg="",t.wrap&&(e.adler=1&t.wrap),t.mode=P,t.last=0,t.havedict=0,t.dmax=32768,t.head=null,t.hold=0,t.bits=0,t.lencode=t.lendyn=new I.Buf32(n),t.distcode=t.distdyn=new I.Buf32(i),t.sane=1,t.back=-1,N):U}function o(e){var t;return e&&e.state?((t=e.state).wsize=0,t.whave=0,t.wnext=0,a(e)):U}function h(e,t){var r,n;return e&&e.state?(n=e.state,t<0?(r=0,t=-t):(r=1+(t>>4),t<48&&(t&=15)),t&&(t<8||15<t)?U:(null!==n.window&&n.wbits!==t&&(n.window=null),n.wrap=r,n.wbits=t,o(e))):U}function u(e,t){var r,n;return e?(n=new s,(e.state=n).window=null,(r=h(e,t))!==N&&(e.state=null),r):U}var l,f,c=!0;function j(e){if(c){var t;for(l=new I.Buf32(512),f=new I.Buf32(32),t=0;t<144;)e.lens[t++]=8;for(;t<256;)e.lens[t++]=9;for(;t<280;)e.lens[t++]=7;for(;t<288;)e.lens[t++]=8;for(T(D,e.lens,0,288,l,0,e.work,{bits:9}),t=0;t<32;)e.lens[t++]=5;T(F,e.lens,0,32,f,0,e.work,{bits:5}),c=!1}e.lencode=l,e.lenbits=9,e.distcode=f,e.distbits=5}function Z(e,t,r,n){var i,s=e.state;return null===s.window&&(s.wsize=1<<s.wbits,s.wnext=0,s.whave=0,s.window=new I.Buf8(s.wsize)),n>=s.wsize?(I.arraySet(s.window,t,r-s.wsize,s.wsize,0),s.wnext=0,s.whave=s.wsize):(n<(i=s.wsize-s.wnext)&&(i=n),I.arraySet(s.window,t,r-n,i,s.wnext),(n-=i)?(I.arraySet(s.window,t,r-n,n,0),s.wnext=n,s.whave=s.wsize):(s.wnext+=i,s.wnext===s.wsize&&(s.wnext=0),s.whave<s.wsize&&(s.whave+=i))),0}r.inflateReset=o,r.inflateReset2=h,r.inflateResetKeep=a,r.inflateInit=function(e){return u(e,15)},r.inflateInit2=u,r.inflate=function(e,t){var r,n,i,s,a,o,h,u,l,f,c,d,p,m,_,g,b,v,y,w,k,x,S,z,C=0,E=new I.Buf8(4),A=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];if(!e||!e.state||!e.output||!e.input&&0!==e.avail_in)return U;12===(r=e.state).mode&&(r.mode=13),a=e.next_out,i=e.output,h=e.avail_out,s=e.next_in,n=e.input,o=e.avail_in,u=r.hold,l=r.bits,f=o,c=h,x=N;e:for(;;)switch(r.mode){case P:if(0===r.wrap){r.mode=13;break}for(;l<16;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(2&r.wrap&&35615===u){E[r.check=0]=255&u,E[1]=u>>>8&255,r.check=B(r.check,E,2,0),l=u=0,r.mode=2;break}if(r.flags=0,r.head&&(r.head.done=!1),!(1&r.wrap)||(((255&u)<<8)+(u>>8))%31){e.msg="incorrect header check",r.mode=30;break}if(8!=(15&u)){e.msg="unknown compression method",r.mode=30;break}if(l-=4,k=8+(15&(u>>>=4)),0===r.wbits)r.wbits=k;else if(k>r.wbits){e.msg="invalid window size",r.mode=30;break}r.dmax=1<<k,e.adler=r.check=1,r.mode=512&u?10:12,l=u=0;break;case 2:for(;l<16;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(r.flags=u,8!=(255&r.flags)){e.msg="unknown compression method",r.mode=30;break}if(57344&r.flags){e.msg="unknown header flags set",r.mode=30;break}r.head&&(r.head.text=u>>8&1),512&r.flags&&(E[0]=255&u,E[1]=u>>>8&255,r.check=B(r.check,E,2,0)),l=u=0,r.mode=3;case 3:for(;l<32;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.head&&(r.head.time=u),512&r.flags&&(E[0]=255&u,E[1]=u>>>8&255,E[2]=u>>>16&255,E[3]=u>>>24&255,r.check=B(r.check,E,4,0)),l=u=0,r.mode=4;case 4:for(;l<16;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.head&&(r.head.xflags=255&u,r.head.os=u>>8),512&r.flags&&(E[0]=255&u,E[1]=u>>>8&255,r.check=B(r.check,E,2,0)),l=u=0,r.mode=5;case 5:if(1024&r.flags){for(;l<16;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.length=u,r.head&&(r.head.extra_len=u),512&r.flags&&(E[0]=255&u,E[1]=u>>>8&255,r.check=B(r.check,E,2,0)),l=u=0}else r.head&&(r.head.extra=null);r.mode=6;case 6:if(1024&r.flags&&(o<(d=r.length)&&(d=o),d&&(r.head&&(k=r.head.extra_len-r.length,r.head.extra||(r.head.extra=new Array(r.head.extra_len)),I.arraySet(r.head.extra,n,s,d,k)),512&r.flags&&(r.check=B(r.check,n,d,s)),o-=d,s+=d,r.length-=d),r.length))break e;r.length=0,r.mode=7;case 7:if(2048&r.flags){if(0===o)break e;for(d=0;k=n[s+d++],r.head&&k&&r.length<65536&&(r.head.name+=String.fromCharCode(k)),k&&d<o;);if(512&r.flags&&(r.check=B(r.check,n,d,s)),o-=d,s+=d,k)break e}else r.head&&(r.head.name=null);r.length=0,r.mode=8;case 8:if(4096&r.flags){if(0===o)break e;for(d=0;k=n[s+d++],r.head&&k&&r.length<65536&&(r.head.comment+=String.fromCharCode(k)),k&&d<o;);if(512&r.flags&&(r.check=B(r.check,n,d,s)),o-=d,s+=d,k)break e}else r.head&&(r.head.comment=null);r.mode=9;case 9:if(512&r.flags){for(;l<16;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(u!==(65535&r.check)){e.msg="header crc mismatch",r.mode=30;break}l=u=0}r.head&&(r.head.hcrc=r.flags>>9&1,r.head.done=!0),e.adler=r.check=0,r.mode=12;break;case 10:for(;l<32;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}e.adler=r.check=L(u),l=u=0,r.mode=11;case 11:if(0===r.havedict)return e.next_out=a,e.avail_out=h,e.next_in=s,e.avail_in=o,r.hold=u,r.bits=l,2;e.adler=r.check=1,r.mode=12;case 12:if(5===t||6===t)break e;case 13:if(r.last){u>>>=7&l,l-=7&l,r.mode=27;break}for(;l<3;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}switch(r.last=1&u,l-=1,3&(u>>>=1)){case 0:r.mode=14;break;case 1:if(j(r),r.mode=20,6!==t)break;u>>>=2,l-=2;break e;case 2:r.mode=17;break;case 3:e.msg="invalid block type",r.mode=30}u>>>=2,l-=2;break;case 14:for(u>>>=7&l,l-=7&l;l<32;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if((65535&u)!=(u>>>16^65535)){e.msg="invalid stored block lengths",r.mode=30;break}if(r.length=65535&u,l=u=0,r.mode=15,6===t)break e;case 15:r.mode=16;case 16:if(d=r.length){if(o<d&&(d=o),h<d&&(d=h),0===d)break e;I.arraySet(i,n,s,d,a),o-=d,s+=d,h-=d,a+=d,r.length-=d;break}r.mode=12;break;case 17:for(;l<14;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(r.nlen=257+(31&u),u>>>=5,l-=5,r.ndist=1+(31&u),u>>>=5,l-=5,r.ncode=4+(15&u),u>>>=4,l-=4,286<r.nlen||30<r.ndist){e.msg="too many length or distance symbols",r.mode=30;break}r.have=0,r.mode=18;case 18:for(;r.have<r.ncode;){for(;l<3;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.lens[A[r.have++]]=7&u,u>>>=3,l-=3}for(;r.have<19;)r.lens[A[r.have++]]=0;if(r.lencode=r.lendyn,r.lenbits=7,S={bits:r.lenbits},x=T(0,r.lens,0,19,r.lencode,0,r.work,S),r.lenbits=S.bits,x){e.msg="invalid code lengths set",r.mode=30;break}r.have=0,r.mode=19;case 19:for(;r.have<r.nlen+r.ndist;){for(;g=(C=r.lencode[u&(1<<r.lenbits)-1])>>>16&255,b=65535&C,!((_=C>>>24)<=l);){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(b<16)u>>>=_,l-=_,r.lens[r.have++]=b;else{if(16===b){for(z=_+2;l<z;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(u>>>=_,l-=_,0===r.have){e.msg="invalid bit length repeat",r.mode=30;break}k=r.lens[r.have-1],d=3+(3&u),u>>>=2,l-=2}else if(17===b){for(z=_+3;l<z;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}l-=_,k=0,d=3+(7&(u>>>=_)),u>>>=3,l-=3}else{for(z=_+7;l<z;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}l-=_,k=0,d=11+(127&(u>>>=_)),u>>>=7,l-=7}if(r.have+d>r.nlen+r.ndist){e.msg="invalid bit length repeat",r.mode=30;break}for(;d--;)r.lens[r.have++]=k}}if(30===r.mode)break;if(0===r.lens[256]){e.msg="invalid code -- missing end-of-block",r.mode=30;break}if(r.lenbits=9,S={bits:r.lenbits},x=T(D,r.lens,0,r.nlen,r.lencode,0,r.work,S),r.lenbits=S.bits,x){e.msg="invalid literal/lengths set",r.mode=30;break}if(r.distbits=6,r.distcode=r.distdyn,S={bits:r.distbits},x=T(F,r.lens,r.nlen,r.ndist,r.distcode,0,r.work,S),r.distbits=S.bits,x){e.msg="invalid distances set",r.mode=30;break}if(r.mode=20,6===t)break e;case 20:r.mode=21;case 21:if(6<=o&&258<=h){e.next_out=a,e.avail_out=h,e.next_in=s,e.avail_in=o,r.hold=u,r.bits=l,R(e,c),a=e.next_out,i=e.output,h=e.avail_out,s=e.next_in,n=e.input,o=e.avail_in,u=r.hold,l=r.bits,12===r.mode&&(r.back=-1);break}for(r.back=0;g=(C=r.lencode[u&(1<<r.lenbits)-1])>>>16&255,b=65535&C,!((_=C>>>24)<=l);){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(g&&0==(240&g)){for(v=_,y=g,w=b;g=(C=r.lencode[w+((u&(1<<v+y)-1)>>v)])>>>16&255,b=65535&C,!(v+(_=C>>>24)<=l);){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}u>>>=v,l-=v,r.back+=v}if(u>>>=_,l-=_,r.back+=_,r.length=b,0===g){r.mode=26;break}if(32&g){r.back=-1,r.mode=12;break}if(64&g){e.msg="invalid literal/length code",r.mode=30;break}r.extra=15&g,r.mode=22;case 22:if(r.extra){for(z=r.extra;l<z;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.length+=u&(1<<r.extra)-1,u>>>=r.extra,l-=r.extra,r.back+=r.extra}r.was=r.length,r.mode=23;case 23:for(;g=(C=r.distcode[u&(1<<r.distbits)-1])>>>16&255,b=65535&C,!((_=C>>>24)<=l);){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(0==(240&g)){for(v=_,y=g,w=b;g=(C=r.distcode[w+((u&(1<<v+y)-1)>>v)])>>>16&255,b=65535&C,!(v+(_=C>>>24)<=l);){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}u>>>=v,l-=v,r.back+=v}if(u>>>=_,l-=_,r.back+=_,64&g){e.msg="invalid distance code",r.mode=30;break}r.offset=b,r.extra=15&g,r.mode=24;case 24:if(r.extra){for(z=r.extra;l<z;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}r.offset+=u&(1<<r.extra)-1,u>>>=r.extra,l-=r.extra,r.back+=r.extra}if(r.offset>r.dmax){e.msg="invalid distance too far back",r.mode=30;break}r.mode=25;case 25:if(0===h)break e;if(d=c-h,r.offset>d){if((d=r.offset-d)>r.whave&&r.sane){e.msg="invalid distance too far back",r.mode=30;break}p=d>r.wnext?(d-=r.wnext,r.wsize-d):r.wnext-d,d>r.length&&(d=r.length),m=r.window}else m=i,p=a-r.offset,d=r.length;for(h<d&&(d=h),h-=d,r.length-=d;i[a++]=m[p++],--d;);0===r.length&&(r.mode=21);break;case 26:if(0===h)break e;i[a++]=r.length,h--,r.mode=21;break;case 27:if(r.wrap){for(;l<32;){if(0===o)break e;o--,u|=n[s++]<<l,l+=8}if(c-=h,e.total_out+=c,r.total+=c,c&&(e.adler=r.check=r.flags?B(r.check,i,c,a-c):O(r.check,i,c,a-c)),c=h,(r.flags?u:L(u))!==r.check){e.msg="incorrect data check",r.mode=30;break}l=u=0}r.mode=28;case 28:if(r.wrap&&r.flags){for(;l<32;){if(0===o)break e;o--,u+=n[s++]<<l,l+=8}if(u!==(4294967295&r.total)){e.msg="incorrect length check",r.mode=30;break}l=u=0}r.mode=29;case 29:x=1;break e;case 30:x=-3;break e;case 31:return-4;case 32:default:return U}return e.next_out=a,e.avail_out=h,e.next_in=s,e.avail_in=o,r.hold=u,r.bits=l,(r.wsize||c!==e.avail_out&&r.mode<30&&(r.mode<27||4!==t))&&Z(e,e.output,e.next_out,c-e.avail_out)?(r.mode=31,-4):(f-=e.avail_in,c-=e.avail_out,e.total_in+=f,e.total_out+=c,r.total+=c,r.wrap&&c&&(e.adler=r.check=r.flags?B(r.check,i,c,e.next_out-c):O(r.check,i,c,e.next_out-c)),e.data_type=r.bits+(r.last?64:0)+(12===r.mode?128:0)+(20===r.mode||15===r.mode?256:0),(0==f&&0===c||4===t)&&x===N&&(x=-5),x)},r.inflateEnd=function(e){if(!e||!e.state)return U;var t=e.state;return t.window&&(t.window=null),e.state=null,N},r.inflateGetHeader=function(e,t){var r;return e&&e.state?0==(2&(r=e.state).wrap)?U:((r.head=t).done=!1,N):U},r.inflateSetDictionary=function(e,t){var r,n=t.length;return e&&e.state?0!==(r=e.state).wrap&&11!==r.mode?U:11===r.mode&&O(1,t,n,0)!==r.check?-3:Z(e,t,n,n)?(r.mode=31,-4):(r.havedict=1,N):U},r.inflateInfo="pako inflate (from Nodeca project)"},{"../utils/common":41,"./adler32":43,"./crc32":45,"./inffast":48,"./inftrees":50}],50:[function(e,t,r){"use strict";var D=e("../utils/common"),F=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258,0,0],N=[16,16,16,16,16,16,16,16,17,17,17,17,18,18,18,18,19,19,19,19,20,20,20,20,21,21,21,21,16,72,78],U=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577,0,0],P=[16,16,16,16,17,17,18,18,19,19,20,20,21,21,22,22,23,23,24,24,25,25,26,26,27,27,28,28,29,29,64,64];t.exports=function(e,t,r,n,i,s,a,o){var h,u,l,f,c,d,p,m,_,g=o.bits,b=0,v=0,y=0,w=0,k=0,x=0,S=0,z=0,C=0,E=0,A=null,I=0,O=new D.Buf16(16),B=new D.Buf16(16),R=null,T=0;for(b=0;b<=15;b++)O[b]=0;for(v=0;v<n;v++)O[t[r+v]]++;for(k=g,w=15;1<=w&&0===O[w];w--);if(w<k&&(k=w),0===w)return i[s++]=20971520,i[s++]=20971520,o.bits=1,0;for(y=1;y<w&&0===O[y];y++);for(k<y&&(k=y),b=z=1;b<=15;b++)if(z<<=1,(z-=O[b])<0)return-1;if(0<z&&(0===e||1!==w))return-1;for(B[1]=0,b=1;b<15;b++)B[b+1]=B[b]+O[b];for(v=0;v<n;v++)0!==t[r+v]&&(a[B[t[r+v]]++]=v);if(d=0===e?(A=R=a,19):1===e?(A=F,I-=257,R=N,T-=257,256):(A=U,R=P,-1),b=y,c=s,S=v=E=0,l=-1,f=(C=1<<(x=k))-1,1===e&&852<C||2===e&&592<C)return 1;for(;;){for(p=b-S,_=a[v]<d?(m=0,a[v]):a[v]>d?(m=R[T+a[v]],A[I+a[v]]):(m=96,0),h=1<<b-S,y=u=1<<x;i[c+(E>>S)+(u-=h)]=p<<24|m<<16|_|0,0!==u;);for(h=1<<b-1;E&h;)h>>=1;if(0!==h?(E&=h-1,E+=h):E=0,v++,0==--O[b]){if(b===w)break;b=t[r+a[v]]}if(k<b&&(E&f)!==l){for(0===S&&(S=k),c+=y,z=1<<(x=b-S);x+S<w&&!((z-=O[x+S])<=0);)x++,z<<=1;if(C+=1<<x,1===e&&852<C||2===e&&592<C)return 1;i[l=E&f]=k<<24|x<<16|c-s|0}}return 0!==E&&(i[c+E]=b-S<<24|64<<16|0),o.bits=k,0}},{"../utils/common":41}],51:[function(e,t,r){"use strict";t.exports={2:"need dictionary",1:"stream end",0:"","-1":"file error","-2":"stream error","-3":"data error","-4":"insufficient memory","-5":"buffer error","-6":"incompatible version"}},{}],52:[function(e,t,r){"use strict";var i=e("../utils/common"),o=0,h=1;function n(e){for(var t=e.length;0<=--t;)e[t]=0}var s=0,a=29,u=256,l=u+1+a,f=30,c=19,_=2*l+1,g=15,d=16,p=7,m=256,b=16,v=17,y=18,w=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],k=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],x=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,3,7],S=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15],z=new Array(2*(l+2));n(z);var C=new Array(2*f);n(C);var E=new Array(512);n(E);var A=new Array(256);n(A);var I=new Array(a);n(I);var O,B,R,T=new Array(f);function D(e,t,r,n,i){this.static_tree=e,this.extra_bits=t,this.extra_base=r,this.elems=n,this.max_length=i,this.has_stree=e&&e.length}function F(e,t){this.dyn_tree=e,this.max_code=0,this.stat_desc=t}function N(e){return e<256?E[e]:E[256+(e>>>7)]}function U(e,t){e.pending_buf[e.pending++]=255&t,e.pending_buf[e.pending++]=t>>>8&255}function P(e,t,r){e.bi_valid>d-r?(e.bi_buf|=t<<e.bi_valid&65535,U(e,e.bi_buf),e.bi_buf=t>>d-e.bi_valid,e.bi_valid+=r-d):(e.bi_buf|=t<<e.bi_valid&65535,e.bi_valid+=r)}function L(e,t,r){P(e,r[2*t],r[2*t+1])}function j(e,t){for(var r=0;r|=1&e,e>>>=1,r<<=1,0<--t;);return r>>>1}function Z(e,t,r){var n,i,s=new Array(g+1),a=0;for(n=1;n<=g;n++)s[n]=a=a+r[n-1]<<1;for(i=0;i<=t;i++){var o=e[2*i+1];0!==o&&(e[2*i]=j(s[o]++,o))}}function W(e){var t;for(t=0;t<l;t++)e.dyn_ltree[2*t]=0;for(t=0;t<f;t++)e.dyn_dtree[2*t]=0;for(t=0;t<c;t++)e.bl_tree[2*t]=0;e.dyn_ltree[2*m]=1,e.opt_len=e.static_len=0,e.last_lit=e.matches=0}function M(e){8<e.bi_valid?U(e,e.bi_buf):0<e.bi_valid&&(e.pending_buf[e.pending++]=e.bi_buf),e.bi_buf=0,e.bi_valid=0}function H(e,t,r,n){var i=2*t,s=2*r;return e[i]<e[s]||e[i]===e[s]&&n[t]<=n[r]}function G(e,t,r){for(var n=e.heap[r],i=r<<1;i<=e.heap_len&&(i<e.heap_len&&H(t,e.heap[i+1],e.heap[i],e.depth)&&i++,!H(t,n,e.heap[i],e.depth));)e.heap[r]=e.heap[i],r=i,i<<=1;e.heap[r]=n}function K(e,t,r){var n,i,s,a,o=0;if(0!==e.last_lit)for(;n=e.pending_buf[e.d_buf+2*o]<<8|e.pending_buf[e.d_buf+2*o+1],i=e.pending_buf[e.l_buf+o],o++,0===n?L(e,i,t):(L(e,(s=A[i])+u+1,t),0!==(a=w[s])&&P(e,i-=I[s],a),L(e,s=N(--n),r),0!==(a=k[s])&&P(e,n-=T[s],a)),o<e.last_lit;);L(e,m,t)}function Y(e,t){var r,n,i,s=t.dyn_tree,a=t.stat_desc.static_tree,o=t.stat_desc.has_stree,h=t.stat_desc.elems,u=-1;for(e.heap_len=0,e.heap_max=_,r=0;r<h;r++)0!==s[2*r]?(e.heap[++e.heap_len]=u=r,e.depth[r]=0):s[2*r+1]=0;for(;e.heap_len<2;)s[2*(i=e.heap[++e.heap_len]=u<2?++u:0)]=1,e.depth[i]=0,e.opt_len--,o&&(e.static_len-=a[2*i+1]);for(t.max_code=u,r=e.heap_len>>1;1<=r;r--)G(e,s,r);for(i=h;r=e.heap[1],e.heap[1]=e.heap[e.heap_len--],G(e,s,1),n=e.heap[1],e.heap[--e.heap_max]=r,e.heap[--e.heap_max]=n,s[2*i]=s[2*r]+s[2*n],e.depth[i]=(e.depth[r]>=e.depth[n]?e.depth[r]:e.depth[n])+1,s[2*r+1]=s[2*n+1]=i,e.heap[1]=i++,G(e,s,1),2<=e.heap_len;);e.heap[--e.heap_max]=e.heap[1],function(e,t){var r,n,i,s,a,o,h=t.dyn_tree,u=t.max_code,l=t.stat_desc.static_tree,f=t.stat_desc.has_stree,c=t.stat_desc.extra_bits,d=t.stat_desc.extra_base,p=t.stat_desc.max_length,m=0;for(s=0;s<=g;s++)e.bl_count[s]=0;for(h[2*e.heap[e.heap_max]+1]=0,r=e.heap_max+1;r<_;r++)p<(s=h[2*h[2*(n=e.heap[r])+1]+1]+1)&&(s=p,m++),h[2*n+1]=s,u<n||(e.bl_count[s]++,a=0,d<=n&&(a=c[n-d]),o=h[2*n],e.opt_len+=o*(s+a),f&&(e.static_len+=o*(l[2*n+1]+a)));if(0!==m){do{for(s=p-1;0===e.bl_count[s];)s--;e.bl_count[s]--,e.bl_count[s+1]+=2,e.bl_count[p]--,m-=2}while(0<m);for(s=p;0!==s;s--)for(n=e.bl_count[s];0!==n;)u<(i=e.heap[--r])||(h[2*i+1]!==s&&(e.opt_len+=(s-h[2*i+1])*h[2*i],h[2*i+1]=s),n--)}}(e,t),Z(s,u,e.bl_count)}function X(e,t,r){var n,i,s=-1,a=t[1],o=0,h=7,u=4;for(0===a&&(h=138,u=3),t[2*(r+1)+1]=65535,n=0;n<=r;n++)i=a,a=t[2*(n+1)+1],++o<h&&i===a||(o<u?e.bl_tree[2*i]+=o:0!==i?(i!==s&&e.bl_tree[2*i]++,e.bl_tree[2*b]++):o<=10?e.bl_tree[2*v]++:e.bl_tree[2*y]++,s=i,u=(o=0)===a?(h=138,3):i===a?(h=6,3):(h=7,4))}function V(e,t,r){var n,i,s=-1,a=t[1],o=0,h=7,u=4;for(0===a&&(h=138,u=3),n=0;n<=r;n++)if(i=a,a=t[2*(n+1)+1],!(++o<h&&i===a)){if(o<u)for(;L(e,i,e.bl_tree),0!=--o;);else 0!==i?(i!==s&&(L(e,i,e.bl_tree),o--),L(e,b,e.bl_tree),P(e,o-3,2)):o<=10?(L(e,v,e.bl_tree),P(e,o-3,3)):(L(e,y,e.bl_tree),P(e,o-11,7));s=i,u=(o=0)===a?(h=138,3):i===a?(h=6,3):(h=7,4)}}n(T);var q=!1;function J(e,t,r,n){P(e,(s<<1)+(n?1:0),3),function(e,t,r,n){M(e),n&&(U(e,r),U(e,~r)),i.arraySet(e.pending_buf,e.window,t,r,e.pending),e.pending+=r}(e,t,r,!0)}r._tr_init=function(e){q||(function(){var e,t,r,n,i,s=new Array(g+1);for(n=r=0;n<a-1;n++)for(I[n]=r,e=0;e<1<<w[n];e++)A[r++]=n;for(A[r-1]=n,n=i=0;n<16;n++)for(T[n]=i,e=0;e<1<<k[n];e++)E[i++]=n;for(i>>=7;n<f;n++)for(T[n]=i<<7,e=0;e<1<<k[n]-7;e++)E[256+i++]=n;for(t=0;t<=g;t++)s[t]=0;for(e=0;e<=143;)z[2*e+1]=8,e++,s[8]++;for(;e<=255;)z[2*e+1]=9,e++,s[9]++;for(;e<=279;)z[2*e+1]=7,e++,s[7]++;for(;e<=287;)z[2*e+1]=8,e++,s[8]++;for(Z(z,l+1,s),e=0;e<f;e++)C[2*e+1]=5,C[2*e]=j(e,5);O=new D(z,w,u+1,l,g),B=new D(C,k,0,f,g),R=new D(new Array(0),x,0,c,p)}(),q=!0),e.l_desc=new F(e.dyn_ltree,O),e.d_desc=new F(e.dyn_dtree,B),e.bl_desc=new F(e.bl_tree,R),e.bi_buf=0,e.bi_valid=0,W(e)},r._tr_stored_block=J,r._tr_flush_block=function(e,t,r,n){var i,s,a=0;0<e.level?(2===e.strm.data_type&&(e.strm.data_type=function(e){var t,r=4093624447;for(t=0;t<=31;t++,r>>>=1)if(1&r&&0!==e.dyn_ltree[2*t])return o;if(0!==e.dyn_ltree[18]||0!==e.dyn_ltree[20]||0!==e.dyn_ltree[26])return h;for(t=32;t<u;t++)if(0!==e.dyn_ltree[2*t])return h;return o}(e)),Y(e,e.l_desc),Y(e,e.d_desc),a=function(e){var t;for(X(e,e.dyn_ltree,e.l_desc.max_code),X(e,e.dyn_dtree,e.d_desc.max_code),Y(e,e.bl_desc),t=c-1;3<=t&&0===e.bl_tree[2*S[t]+1];t--);return e.opt_len+=3*(t+1)+5+5+4,t}(e),i=e.opt_len+3+7>>>3,(s=e.static_len+3+7>>>3)<=i&&(i=s)):i=s=r+5,r+4<=i&&-1!==t?J(e,t,r,n):4===e.strategy||s===i?(P(e,2+(n?1:0),3),K(e,z,C)):(P(e,4+(n?1:0),3),function(e,t,r,n){var i;for(P(e,t-257,5),P(e,r-1,5),P(e,n-4,4),i=0;i<n;i++)P(e,e.bl_tree[2*S[i]+1],3);V(e,e.dyn_ltree,t-1),V(e,e.dyn_dtree,r-1)}(e,e.l_desc.max_code+1,e.d_desc.max_code+1,a+1),K(e,e.dyn_ltree,e.dyn_dtree)),W(e),n&&M(e)},r._tr_tally=function(e,t,r){return e.pending_buf[e.d_buf+2*e.last_lit]=t>>>8&255,e.pending_buf[e.d_buf+2*e.last_lit+1]=255&t,e.pending_buf[e.l_buf+e.last_lit]=255&r,e.last_lit++,0===t?e.dyn_ltree[2*r]++:(e.matches++,t--,e.dyn_ltree[2*(A[r]+u+1)]++,e.dyn_dtree[2*N(t)]++),e.last_lit===e.lit_bufsize-1},r._tr_align=function(e){P(e,2,3),L(e,m,z),function(e){16===e.bi_valid?(U(e,e.bi_buf),e.bi_buf=0,e.bi_valid=0):8<=e.bi_valid&&(e.pending_buf[e.pending++]=255&e.bi_buf,e.bi_buf>>=8,e.bi_valid-=8)}(e)}},{"../utils/common":41}],53:[function(e,t,r){"use strict";t.exports=function(){this.input=null,this.next_in=0,this.avail_in=0,this.total_in=0,this.output=null,this.next_out=0,this.avail_out=0,this.total_out=0,this.msg="",this.state=null,this.data_type=2,this.adler=0}},{}],54:[function(e,t,r){(function(e){!function(r,n){"use strict";if(!r.setImmediate){var i,s,t,a,o=1,h={},u=!1,l=r.document,e=Object.getPrototypeOf&&Object.getPrototypeOf(r);e=e&&e.setTimeout?e:r,i="[object process]"==={}.toString.call(r.process)?function(e){process.nextTick(function(){c(e)})}:function(){if(r.postMessage&&!r.importScripts){var e=!0,t=r.onmessage;return r.onmessage=function(){e=!1},r.postMessage("","*"),r.onmessage=t,e}}()?(a="setImmediate$"+Math.random()+"$",r.addEventListener?r.addEventListener("message",d,!1):r.attachEvent("onmessage",d),function(e){r.postMessage(a+e,"*")}):r.MessageChannel?((t=new MessageChannel).port1.onmessage=function(e){c(e.data)},function(e){t.port2.postMessage(e)}):l&&"onreadystatechange"in l.createElement("script")?(s=l.documentElement,function(e){var t=l.createElement("script");t.onreadystatechange=function(){c(e),t.onreadystatechange=null,s.removeChild(t),t=null},s.appendChild(t)}):function(e){setTimeout(c,0,e)},e.setImmediate=function(e){"function"!=typeof e&&(e=new Function(""+e));for(var t=new Array(arguments.length-1),r=0;r<t.length;r++)t[r]=arguments[r+1];var n={callback:e,args:t};return h[o]=n,i(o),o++},e.clearImmediate=f}function f(e){delete h[e]}function c(e){if(u)setTimeout(c,0,e);else{var t=h[e];if(t){u=!0;try{!function(e){var t=e.callback,r=e.args;switch(r.length){case 0:t();break;case 1:t(r[0]);break;case 2:t(r[0],r[1]);break;case 3:t(r[0],r[1],r[2]);break;default:t.apply(n,r)}}(t)}finally{f(e),u=!1}}}}function d(e){e.source===r&&"string"==typeof e.data&&0===e.data.indexOf(a)&&c(+e.data.slice(a.length))}}("undefined"==typeof self?void 0===e?this:e:self)}).call(this,"undefined"!=typeof global?global:"undefined"!=typeof self?self:"undefined"!=typeof window?window:{})},{}]},{},[10])(10)});
function createCoverReader({zip, getPdfEngine, createCanvas, parseXml, decodeImage}) {
  const MiB = 1024 * 1024;
  const longEdge = 1800;
  const rasterTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  const localOrigin = 'https://epub.local';
  const utf8 = new TextDecoder();
  const named = (root, name) => [...root.getElementsByTagNameNS('*', name)];

  function readText(bytes) {
    const [first,second] = bytes;
    let encoding = 'utf-8';
    if (first === 0xff && second === 0xfe || first === 0x3c && second === 0) encoding = 'utf-16le';
    if (first === 0xfe && second === 0xff || first === 0 && second === 0x3c) encoding = 'utf-16be';
    const xml = new TextDecoder(encoding,{fatal:true}).decode(bytes);
    const start = /^(?:\s|<\?[\s\S]*?\?>|<!--[\s\S]*?-->)*/.exec(xml)[0].length;
    const remainder = xml.slice(start);
    let body = xml;
    if (remainder.startsWith('<!DOCTYPE')) {
      const declaration = /^<!DOCTYPE[^>\[]*>/.exec(remainder);
      if (!declaration) throw Error('Ce document contient une déclaration XML non prise en charge.');
      body = xml.slice(0,start) + xml.slice(start + declaration[0].length);
    }
    // &nbsp; ou &eacute; sont permis dans les pages d'un EPUB 2, mais inconnus du lecteur XML : le livre entier restait illisible.
    const entity = document.createElement('textarea');
    body = body.replace(/&(?!(?:amp|lt|gt|quot|apos);)[a-z][a-z0-9]{1,30};/giu, name => {
      entity.innerHTML = name;
      return entity.value === name ? '&amp;' + name.slice(1) : entity.value;
    });
    const root = parseXml(body);
    if (named(root, 'parsererror').length) throw Error('Les métadonnées du livre sont illisibles.');
    return root;
  }

  function archivePath(base, reference) {
    if (!reference) return '';
    try {
      const current = new URL(base.split('/').map(encodeURIComponent).join('/'), localOrigin + '/');
      const path = new URL(reference, current);
      if (path.origin !== localOrigin || path.username || path.password || path.search) return '';
      return path.pathname.slice(1).split('/').map(part => {
        const name = decodeURIComponent(part);
        if (name === '.' || name === '..' || /[/\\\u0000]/u.test(name)) throw Error('Chemin non valide.');
        return name;
      }).join('/');
    } catch { return ''; }
  }

  async function readEntry(archive, path, limit) {
    if (archive.readEntry) return archive.readEntry(path, limit);
    const entry = path && archive.file(path);
    if (!entry || (entry.unsafeOriginalName && entry.unsafeOriginalName !== path)) return null;
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      const stream = entry.internalStream('uint8array');
      stream.on('data', chunk => {
        size += chunk.byteLength;
        if (size > limit) {
          stream.pause();
          reject(Error('Cette ressource du livre est trop volumineuse pour l’aperçu.'));
        } else {
          chunks.push(chunk);
        }
      }).on('error', reject).on('end', () => {
        if (size > limit) return;
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(bytes);
      }).resume();
    });
  }

  function findIsbn(value) {
    const candidates = String(value || '').match(/(?:\b97[89](?:[ \t-]*\d){10}\b|\b\d(?:[ \t-]*\d){8}[ \t-]*[\dXx]\b)/g) || [];
    return candidates.map(value => value.replace(/[ \t-]/g, '').toUpperCase()).find(value => {
      const sum = [...value].reduce((total, digit, index) => {
        const weight = value.length === 10 ? 10 - index : index % 2 ? 3 : 1;
        return total + weight * (digit === 'X' ? 10 : Number(digit));
      }, 0);
      return sum % (value.length === 10 ? 11 : 10) === 0;
    }) || '';
  }

  async function epubPackage(bytes) {
    const archive = bookDocument.size(bytes) > bookDocument.singleUploadBytes
      ? await bookDocument.openZip(bytes) : await zip.loadAsync(await bookDocument.bytes(bytes));
    const mime = await readEntry(archive, 'mimetype', 256);
    if (utf8.decode(mime || new Uint8Array()) !== 'application/epub+zip') throw Error('Ce fichier ZIP n’est pas un EPUB reconnu.');
    const container = await readEntry(archive, 'META-INF/container.xml', 256 * 1024);
    if (!container) throw Error('Le sommaire de l’EPUB est introuvable.');
    const rootfile = named(readText(container), 'rootfile').find(node => node.getAttribute('full-path'));
    const opfPath = archivePath('', rootfile?.getAttribute('full-path'));
    const opfFile = await readEntry(archive, opfPath, 2 * MiB);
    if (!opfFile) throw Error('Le fichier de métadonnées de l’EPUB est introuvable.');
    const opf = readText(opfFile);
    return {archive, opf, opfPath};
  }

  async function openEpub(bytes,cancelled = () => false) {
    const {archive, opf, opfPath} = await epubPackage(bytes);
    const items = new Map(named(opf, 'item').map(node => [node.getAttribute('id'), node]));
    const paths = named(opf, 'itemref').map(ref => items.get(ref.getAttribute('idref')))
      .filter(item => item && /html/i.test(item.getAttribute('media-type')))
      .map(item => archivePath(opfPath, item.getAttribute('href'))).filter(Boolean);
    if (!paths.length) throw Error('Aucun chapitre lisible dans cet EPUB.');
    const chapterTitles = [];
    const manifest = [...items.values()];
    const nav = manifest.find(item => item.getAttribute('properties')?.split(/\s+/).includes('nav'));
    const ncx = manifest.find(item => item.getAttribute('media-type') === 'application/x-dtbncx+xml');
    const titles = new Map();
    const chapters = [];
    const seenDestinations = new Set();
    const declaredPages = new Map();
    const epubType = el => el?.getAttributeNS('http://www.idpf.org/2007/ops','type') || el?.getAttribute('epub:type') || '';
    for (const item of [nav,ncx].filter(Boolean)) {
      try {
        const path = archivePath(opfPath,item.getAttribute('href'));
        const data = await readEntry(archive,path,2 * MiB);
        if (!data) continue;
        const toc = readText(data);
        const navigations = named(toc,'nav');
        const pageList = navigations.find(el => epubType(el).split(/\s+/).includes('page-list') || el.getAttribute('role') === 'doc-pagelist');
        for (const entry of pageList ? named(pageList,'a') : named(toc,'pageTarget')) {
          const ref = entry.getAttribute('href') || named(entry,'content')[0]?.getAttribute('src');
          const target = archivePath(path,ref);
          if (!target || !ref) continue;
          const number = (entry.getAttribute('value') || (entry.localName === 'a' ? entry : named(entry,'navLabel')[0])?.textContent || '').trim();
          let id;
          try { id = decodeURIComponent(ref.split('#')[1] || ''); } catch { continue; }
          if (!number) continue;
          if (!declaredPages.has(target)) declaredPages.set(target,new Map());
          if (!declaredPages.get(target).has(id)) declaredPages.get(target).set(id,number);
        }
        const menu = navigations.find(el => epubType(el).split(/\s+/).includes('toc') || el.getAttribute('role') === 'doc-toc');
        const entries = chapters.length ? [] : menu ? named(menu,'a') : named(toc,'navPoint');
        for (const entry of entries) {
          const ref = entry.getAttribute('href') || named(entry,'content')[0]?.getAttribute('src');
          const target = archivePath(path,ref);
          const title = (entry.localName === 'a' ? entry : named(entry,'navLabel')[0])?.textContent?.trim();
          const position = paths.indexOf(target);
          if (!title || position < 0) continue;
          let anchor = '';
          try { anchor = decodeURIComponent(ref.split('#')[1] || ''); } catch { continue; }
          const key = position+'#'+anchor;
          if (seenDestinations.has(key)) continue;
          seenDestinations.add(key);
          const label = title.slice(0,180);
          if (!titles.has(target)) titles.set(target,label);
          chapters.push({position,anchor,label});
        }
      } catch { /* A damaged optional table of contents does not prevent reading the spine. */ }
    }
    // The spine orders documents. A title page, map or appendix can be in both the spine
    // and the table of contents without being a chapter of the novel.
    const sectionInfo = [];
    const ordered = chapters.sort((a,b) => a.position-b.position);
    const clean = value => String(value || '').replace(/\s+/gu,' ').trim();
    const titleLines = node => {
      const lines = [''];
      const walk = item => {
        if (item.nodeType === 3) lines[lines.length-1] += item.nodeValue;
        else if (item.localName === 'br') lines.push('');
        else for (const child of item.childNodes) walk(child);
      };
      if (node) walk(node);
      return lines.map(clean).filter(Boolean).join(' · ');
    };
    const normal = value => clean(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const editionTitle = named(opf,'metadata')[0] && named(named(opf,'metadata')[0],'title')[0]?.textContent;
    const bookTitle = normal(editionTitle);
    const chapterPrefix = /^(?:chapitre|chapter|cap[ií]tulo|capitolo|kapitel)\s+([0-9]+(?:[a-z])?|[ivxlcdm]+)(?=$|[\s.:–—-])/iu;
    const chapterNumber = value => {
      const label = clean(value);
      const prefixed = label.match(chapterPrefix);
      const bare = label.replace(/\.$/u,'');
      return prefixed?.[1] || (/^(?:[0-9]+[a-z]?|[IVXLCDM]+)$/u.test(bare) ? bare : '');
    };
    const publisherMatter = /^(?:r[eé]seaux sociaux|suivez[-‑]nous(?: sur les r[eé]seaux sociaux)?|social media|follow us(?: on social media)?|[aà] propos de l['’][eé]diteur|du m[eê]me auteur|de la m[eê]me autrice|dans la m[eê]me collection|also by(?: the author)?)[.!]?$/iu;
    const namedMatter = /^(?:couverture|cover|titre|page de titre|title page|titre original|copyright|mentions l[eé]gales|d[eé]dicace|dedication|sommaire|table des mati[eè]res|contents|table of contents|carte|map|cartes|l['’]aut(?:eur|rice)|about the author|biographie|prologue|[eé]pilogue|remerciements|acknowledg(?:e)?ments|appendice|appendix|avant-propos|pr[eé]face|postface|notes|glossaire|glossary)$/iu;
    const typeTokens = el => clean(epubType(el)).split(' ');
    let legacyChapterCount = 0;
    const weights = [];
    const lines = epubLines();
    for (const [position,path] of paths.entries()) {
      if (cancelled()) throw new DOMException('Lecture fermée.','AbortError');
      const inToc = ordered.filter(entry => entry.position === position);
      let body, heading, title, words=0, types=[], titleRows=[];
      try {
        const data = await readEntry(archive,path,10*MiB);
        if (data) {
          const doc = readText(data);
          body = named(doc,'body')[0];
          if (body) {
            const headings = [...body.querySelectorAll('h1,h2,h3,h4,h5,h6')];
            heading = clean(headings[0]?.textContent);
            titleRows = headings.filter(node => clean(node.textContent)).slice(0,4).flatMap(epubSplit);
            title = clean(named(doc,'title')[0]?.textContent);
            const primary = body.querySelector('section,article,nav');
            types = [...typeTokens(body),...typeTokens(primary)];
            words = clean(body.textContent).match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length || 0;
          }
        }
      } catch { /* Report a missing or damaged section when the reader opens it. */ }
      const label = clean(inToc[0]?.label || heading || (normal(title) !== bookTitle && title) || '');
      if (body) lines.add(body,label,inToc.map(entry => entry.anchor));
      const semanticMatter = types.some(t => /^(?:cover|frontmatter|backmatter|preamble|titlepage|copyright-page|dedication|toc|appendix|acknowledgments|colophon|prologue|epilogue|preface|part)$/.test(t));
      const explicit = types.includes('chapter') || chapterPrefix.test(label);
      // Keep the previous annotation keys even when a publisher page leaves the chapter index.
      const wasMatter = !explicit && (semanticMatter || namedMatter.test(label));
      const entries = inToc.filter(entry => !namedMatter.test(clean(entry.label)));
      const isPlate = !!body && words === 0 && [...body.getElementsByTagName('*')].filter(el => ['img','image'].includes(el.localName)).length === 1;
      const legacy = wasMatter || (isPlate && !explicit && !entries.length) ? [] : entries.slice();
      if (!legacy.length && !wasMatter && (explicit || !ordered.length && (heading || label))) {
        legacy.push({position,anchor:'',label:heading || label});
      }
      const legacyKeys = new Map();
      for (const entry of legacy) {
        legacyChapterCount++;
        legacyKeys.set(entry.anchor,entry === legacy[0] ? '' : '@'+legacyChapterCount);
      }
      const headings = [...body?.querySelectorAll('h1,h2,h3,h4,h5,h6') || []];
      const headingById = new Map([...body?.querySelectorAll('[id]') || []].map(node => [node.id,node]));
      const isMatter = publisherMatter.test(label) || publisherMatter.test(heading) ||
        (!explicit && !chapterNumber(heading) && (semanticMatter || namedMatter.test(label)));
      const kind = isMatter || (isPlate && !explicit && !entries.length) ? 'matter' : 'body';
      const sourceEntries = entries.length ? entries : (explicit || heading || label) ? [{position,anchor:'',label:heading || label}] : [];
      const candidates = [];
      if (kind === 'body') {
        for (const entry of sourceEntries) {
          if (publisherMatter.test(clean(entry.label))) continue;
          // Le sommaire peut viser la page elle-même (l'identifiant du body) : c'est le début du chapitre.
          const wholePage = entry.anchor && entry.anchor === body?.getAttribute('id');
          const anchor = !wholePage && entry.anchor && headingById.get(entry.anchor);
          // Un repère du sommaire absent de la page : s'il est seul, c'est le début du fichier.
          if (entry.anchor && !wholePage && !anchor && sourceEntries.length > 1) continue;
          const lost = entry.anchor && !anchor;
          const opening = anchor ? (anchor.closest('h1,h2,h3,h4,h5,h6') || anchor.querySelector('h1,h2,h3,h4,h5,h6')) : headings[0];
          // « 1 », retour à la ligne, « Sierra » : deux lignes du titre, jamais collées.
          const headingLabel = titleLines(opening);
          const printedNumber = chapterNumber(headingLabel) || chapterNumber(entry.label);
          const displayLabel = printedNumber ? 'Chapitre '+printedNumber : headingLabel || clean(entry.label);
          const noteKey = 'note-chapter-'+(position+1)+(legacyKeys.get(entry.anchor) ?? (candidates.length ? '@'+entry.anchor : ''));
          candidates.push({...entry,...(lost && {anchor:''}),printedNumber,displayLabel,noteKey});
        }
      }
      const cover = types.includes('cover') || /^(?:couverture|cover)$/iu.test(label);
      const center = kind === 'matter' && !isPlate && !types.includes('toc') &&
        (types.some(type => ['frontmatter','preamble','copyright-page','dedication','titlepage'].includes(type)) ||
         /^(?:copyright|biographie|l['’]autrice|dédicace|page de titre)$/iu.test(label)) &&
        !/^(?:sommaire|table des matières|contents|table of contents)$/iu.test(label);
      const pageLabels = declaredPages.get(path);
      const pageBreaks = [];
      if (pageLabels?.has('')) pageBreaks.push({id:'',number:pageLabels.get('')});
      for (const el of body?.querySelectorAll('[id]') || []) {
        const declared = pageLabels?.get(el.id);
        const marker = el.getAttribute('role') === 'doc-pagebreak' || typeTokens(el).includes('pagebreak');
        if (!declared && !marker) continue;
        const number = declared || clean(el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent);
        if (number) pageBreaks.push({id:el.id,number,cutBefore:!marker});
      }
      const titlePage = !cover && !isPlate && (types.includes('titlepage') ||
        /^(?:page de titre|page de garde|title page)$/u.test(editionLabel(label)) ||
        position < 6 && !explicit && words <= 85 && editionLabel(editionTitle) &&
        headings.some(node => editionLabel(node.textContent) === editionLabel(editionTitle)));
      // Prologue, épilogue, interlude : des pages de l'histoire, présentées comme un chapitre.
      const story = !cover && !isPlate && !titlePage && (/^(?:prologue|[ée]pilogue|interlude)(?=$|[\s.:–—-])/iu.test(label) ||
        types.some(type => type === 'prologue' || type === 'epilogue'));
      sectionInfo.push({kind,plate:isPlate,cover,center,titlePage,story,label,chapters:candidates,pageBreaks,
        lines:titleRows,listed:inToc.length > 0,images:Boolean(body?.querySelector('img,image')),
        // La suite d'un chapitre dans un autre fichier, sans titre et absente du sommaire (le prologue d'Unfair).
        follows:kind === 'body' && ordered.length > 0 && !inToc.length && !heading});
      weights.push(Math.max(1,words));
    }
    const printedTotal = sectionInfo.reduce((last,info) => Math.max(last,...info.pageBreaks.map(item => Number(item.number)||0)),0);
    const tocChapters = sectionInfo.flatMap(info => info.chapters);
    epubLinks(sectionInfo,weights,lines);
    sectionInfo.forEach((info,position) => {
      const before = info.follows && sectionInfo[position-1];
      if (!before || !(before.story || before.chapters.length) || /^(?:remerciements?|table |sommaire|playlist|note|avertissement|copyright|[àa] propos)/iu.test(before.label)) return;
      const label = before.chapters.at(-1)?.displayLabel || before.label;
      for (const chapter of info.chapters) Object.assign(chapter,{displayLabel:label,continued:true});
      info.label = label;
    });
    const lastStory = epubStoryEnd(sectionInfo,weights);
    // Des fichiers français se déclarent en anglais : la langue suit le texte.
    const language = lines.language(named(opf,'language')[0]?.textContent?.trim());
    const editionStyles = createEpubEditionStyles(async (path,ref,cache,parse) => {
      const file = archivePath(path,ref);
      if (!file) return [];
      if (!cache.has(file)) cache.set(file,readEntry(archive,file,512*1024).then(bytes => bytes ? parse(utf8.decode(bytes)) : []).catch(() => []));
      return cache.get(file);
    });
    return {count:paths.length,chapterTitles,weights,tocChapters,sectionInfo,printedTotal,language,async read(index,{preview=false}={}) {
      const data = await readEntry(archive, paths[index], 10 * MiB);
      if (!data) throw Error('Ce chapitre est introuvable.');
      const doc = readText(data);
      const body = named(doc, 'body')[0];
      if (!body) throw Error('Ce chapitre est illisible.');
      const heading = [...body.getElementsByTagName('*')].find(node => /^h[1-6]$/i.test(node.localName));
      chapterTitles[index] = heading?.textContent?.trim().slice(0,180) || titles.get(paths[index]) || named(doc,'title')[0]?.textContent?.trim().slice(0,180) || '';
      const fragment = document.createDocumentFragment();
      const info = sectionInfo[index];
      const headings = !preview && !info.titlePage && !info.plate && !info.cover
        && (info.story || info.kind === 'body')
        ? epubOpenings(body,info.story && !info.chapters.length ? [{anchor:'',label:info.label}] : info.chapters,
          {book:lines,label:info.label,numero:info.reminder || info.drawn?.number || '',alone:info.alone}) : new Map();
      const applyEdition = await editionStyles(doc,paths[index],{...info,kind:info.story ? 'body' : info.kind,preview});
      const frame = document.createElement('div');
      frame.className='edition-sheet';
      if (info.center) frame.dataset.editionCenter='';
      if ((preview || info.kind === 'matter' && !info.story) && !info.plate) applyEdition(body,frame);
      fragment.append(frame);
      const allowed = new Set('p div section article aside header footer h1 h2 h3 h4 h5 h6 span em i strong b u s small mark abbr cite dfn q time bdi bdo ruby rt rp br wbr hr ol ul li dl dt dd blockquote sup sub pre code figure figcaption table caption thead tfoot tr td th tbody'.split(' '));
      async function append(source, target) {
        for (const child of source.childNodes) {
          if (child.nodeType === 3 || child.nodeType === 4) { target.append(document.createTextNode(child.nodeValue)); continue; }
          if (child.nodeType !== 1) continue;
          const tag = child.localName.toLowerCase();
          if (['script','style','iframe','embed'].includes(tag)) continue;
          if (child.hasAttribute('hidden')) continue;
          if (tag === 'img' || tag === 'image') {
            const ref = child.getAttribute('src') || child.getAttribute('href') || child.getAttribute('xlink:href');
            const image = await readEntry(archive, archivePath(paths[index], ref), 24 * MiB);
            const spec = image && imageSpec(image);
            if (spec) {
              const node = document.createElement('img');
              node.alt = child.getAttribute('alt') || '';
              node.width = spec.width;
              node.height = spec.height;
              node.src = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(new Blob([image], {type: spec.mime}));
              });
              applyEdition(child,node);
              if (headings.has(child)) {
                node.dataset.readerChapter = 'image';
                node.dataset.readerGroupe = headings.get(child).groupe;
                node.dataset.source = ((ref || '').split('/').pop()+' '+(child.closest('a')?.getAttribute('href') || '')).slice(0,120);
              }
              target.append(node);
            } else if (child.getAttribute('alt')) {
              target.append(document.createTextNode(child.getAttribute('alt')));
            }
            continue;
          }
          const ref = tag === 'a' && child.getAttribute('href');
          const dest = ref && archivePath(paths[index],ref);
          const next = allowed.has(tag) || (dest && paths.includes(dest)) ? document.createElement(tag) :
            child.getAttribute('id') || child.getAttribute('name') ? document.createElement('span') : target;
          // Un repère posé sur un titre, ou un lien vers une page absente du livre, reste du texte : le toucher ne fait rien.
          if (next.localName === 'a' && next !== target) {
            next.href = '#';
            next.dataset.epubSection = String(paths.indexOf(dest));
            try { next.dataset.epubTarget = decodeURIComponent(ref.split('#')[1] || ''); } catch { next.dataset.epubTarget = ''; }
          }
          if (next !== target) {
            for (const attr of ['lang','dir']) {
              const value = child.getAttribute(attr) || (attr === 'lang' && child.getAttribute('xml:lang'));
              if (value) next.setAttribute(attr,value);
            }
            const numericAttributes = {ol:['start'],li:['value'],td:['colspan','rowspan'],th:['colspan','rowspan']};
            for (const attr of numericAttributes[tag] || []) {
              const value = child.getAttribute(attr);
              if (/^-?\d{1,4}$/.test(value || '')) next.setAttribute(attr,value);
            }
            if (tag === 'ol' && child.hasAttribute('reversed')) next.setAttribute('reversed','');
            applyEdition(child,next);
            if (child === heading) next.dataset.chapterHeading = '';
            if (headings.has(child)) {
              next.dataset.readerChapter = headings.get(child).role;
              next.dataset.readerGroupe = headings.get(child).groupe;
              if (headings.get(child).genre !== undefined) next.dataset.readerGenre = headings.get(child).genre;
            }
            const sourceId = child.getAttribute('id') || child.getAttribute('name');
            if (sourceId) next.dataset.epubId = sourceId;
            target.append(next);
          }
          await append(child,next);
        }
      }
      await append(body, frame);
      if (!preview && (info.story || info.kind === 'body')) dressEpubChapter(frame,{words:weights[index],end:index === lastStory,language,
        book:lines,alone:info.alone,reminder:info.reminder,drawn:info.drawn});
      return fragment;
    }};
  }

  async function readingSample(archive,opf,opfPath) {
    const items=named(opf,'item');
    const path=item=>archivePath(opfPath,item?.getAttribute('href'));
    const byId=new Map(items.map(item=>[item.getAttribute('id'),item]));
    const clean=value=>(value || '').replace(/\s+/gu,' ').trim();
    const chapterPaths=[...new Set(named(opf,'itemref').filter(ref=>ref.getAttribute('linear')!=='no')
      .map(ref=>byId.get(ref.getAttribute('idref'))).filter(item=>item && /html/i.test(item.getAttribute('media-type'))
        && !item.getAttribute('properties')?.split(/\s+/).includes('nav')).map(path).filter(Boolean))];
    const load=async p=>{
      if (!p) return null;
      try { const data=await readEntry(archive,p,2*MiB); return data ? readText(data) : null; }
      catch { return null; }
    };
    let toc='';
    for (const item of [items.find(el=>el.getAttribute('properties')?.split(/\s+/).includes('nav')),items.find(el=>/ncx/.test(el.getAttribute('media-type')))]) {
      const doc=await load(path(item));
      if (!doc) continue;
      const nav=named(doc,'nav').find(el=>/\btoc\b/.test(el.getAttribute('epub:type') || el.getAttribute('role') || ''));
      const labels=(nav ? named(nav,'a') : named(doc,'navLabel')).map(el=>clean(el.textContent)).filter(Boolean);
      if (labels.length) { toc=labels.join(' · ').slice(0,4500);break; }
    }
    const visited=new Set();
    async function sample(paths,tail) {
      const passages=[];
      let length=0;
      for (const p of paths.slice(0,10)) {
        if (visited.has(p)) continue;
        const doc=await load(p), body=doc && named(doc,'body')[0];
        if (!body) continue;
        for (const el of body.querySelectorAll('script,style,nav,aside')) el.remove();
        const role=[body,...body.querySelectorAll('section,article')].slice(0,5).map(el=>el.getAttribute('epub:type') || '').join(' ');
        const heading=clean(body.querySelector('h1,h2')?.textContent);
        if (/\b(cover|copyright-page|titlepage|toc|acknowledgments|bibliography|colophon)\b/i.test(role) ||
            /^(remerciements|sommaire|table des matières|copyright|à propos de l.aut|also by|acknowledg)/i.test(heading)) continue;
        const lines=[...body.querySelectorAll('p,blockquote')].map(el=>clean(el.textContent)).filter(Boolean);
        const prose=lines.length ? lines.join('\n') : clean(body.textContent);
        if (prose.length<100) continue;
        visited.add(p);
        const left=16000-length;
        const part=tail ? prose.slice(-left) : prose.slice(0,left);
        if (tail) passages.unshift(part); else passages.push(part);
        length+=part.length+1;
        if (length>=16000 || passages.length>=2) break;
      }
      return passages.join('\n').slice(0,16000);
    }
    // Réserver la fin même si tous les chapitres se trouvent dans un seul fichier XHTML.
    const opening=await sample(chapterPaths,false);
    if (chapterPaths.length<=4) visited.clear();
    const ending=await sample([...chapterPaths].reverse(),true);
    return {toc,opening,ending:ending===opening?'':ending};
  }

  // Pagination de l’édition numérique vérifiée dans la notice Numilog 1823359.
  const ebookEditions=new Map([['9782381512594',380]]);
  const editionPages=isbn=>ebookEditions.get(isbn);

  async function epubPagination(archive,opf,opfPath) {
    const meta=named(opf,'metadata')[0] || opf;
    const declared=named(meta,'meta').find(el=>['schema:numberOfPages','calibre:user_metadata:#pages','calibre:pages'].includes(el.getAttribute('property') || el.getAttribute('name')));
    let value=declared?.getAttribute('content') || declared?.textContent;
    if (declared?.getAttribute('name')==='calibre:user_metadata:#pages') {
      try { value=JSON.parse(value)['#value#'] ?? value; } catch { /* Valeur numérique simple. */ }
    }
    const count=Number(value);
    const pageCount=globalThis.BookMetadata.editionPages(count);
    const ids=named(meta,'identifier');
    let isbn=ids.map(node=>findIsbn(node.textContent)).find(Boolean);
    if (!isbn) {
      const items=new Map(named(opf,'item').map(node=>[node.getAttribute('id'),node]));
      const spine=named(opf,'itemref');
      const references=new Set([...spine.slice(0,8),...spine.slice(-3)]);
      const candidates=new Set();
      for (const ref of references) {
        const item=items.get(ref.getAttribute('idref'));
        if (!item || !/html/i.test(item.getAttribute('media-type'))) continue;
        try {
          const data=await readEntry(archive,archivePath(opfPath,item.getAttribute('href')),256*1024);
          if (!data) continue;
          const body=named(readText(data),'body')[0];
          const content=(body?.textContent || '').replace(/\s+/g,' ');
          if (content.length>12000 || !/copyright|©|droits réservés|propriété intellectuelle|dépôt légal|ISBN/i.test(content)) continue;
          for (const raw of content.match(/\b97[89](?:[ \t-]*\d){10}\b/g) || []) {
            const code=findIsbn(raw);
            if (code) candidates.add(code);
          }
        } catch { /* Une page facultative peut être illisible. */ }
      }
      if (candidates.size===1) isbn=[...candidates][0];
    }
    return {isbn:isbn || '',pageCount:pageCount || editionPages(isbn)};
  }

  async function readEditionPages(bytes) {
    const {archive,opf,opfPath}=await epubPackage(bytes);
    return epubPagination(archive,opf,opfPath);
  }

  async function jacketCopy(archive,opfPath,items) {
    const candidates=items.filter(item=>/html/i.test(item.getAttribute('media-type')) &&
      /(?:back[-_ ]?cover|jacket[-_ ]?copy|quatri[eè]me[-_ ]?de[-_ ]?couverture|4e[-_ ]?de[-_ ]?couverture)/i.test(item.getAttribute('href')));
    for (const item of candidates.slice(0,3)) {
      try {
        const bytes=await readEntry(archive,archivePath(opfPath,item.getAttribute('href')),256*1024);
        if (!bytes) continue;
        const body=named(readText(bytes),'body')[0];
        const lines=body ? named(body,'p').map(node=>node.textContent.trim()).filter(Boolean) : [];
        if (lines.length) return lines.join('\n\n');
      } catch { /* Une quatrième de couverture facultative peut être une simple image. */ }
    }
    return '';
  }

  async function fromEpub(bytes) {
    const {archive, opf, opfPath} = await epubPackage(bytes);
    const metadata = named(opf, 'metadata')[0] || opf;
    const properties = named(metadata, 'meta');
    const refine = (entry, property) => {
      const id = entry.getAttribute('id');
      return id && properties.find(meta => meta.getAttribute('refines') === '#' + id && meta.getAttribute('property') === property)?.textContent.trim();
    };
    const calibre = name => properties.find(meta => meta.getAttribute('name') === 'calibre:' + name)?.getAttribute('content')?.trim();
    const manifest = named(opf, 'manifest')[0];
    const items = manifest ? named(manifest, 'item') : [];
    const meta = properties.find(node => node.getAttribute('name') === 'cover');
    const declared = items.find(item => item.getAttribute('properties')?.split(/\s+/).includes('cover-image'))
      || (meta && items.find(item => item.getAttribute('id') === meta.getAttribute('content')));
    const guide = named(opf, 'reference').find(node => node.getAttribute('type') === 'cover');
    const titles = named(metadata, 'title');
    const creators = named(metadata, 'creator');
    const title = (titles.find(node => refine(node, 'title-type') === 'main') || titles[0])?.textContent.trim() || '';
    const author = (creators.find(node =>
      (refine(node, 'role') || node.getAttribute('opf:role')) === 'aut') || creators[0])?.textContent.trim() || '';
    const {isbn,pageCount}=await epubPagination(archive,opf,opfPath);
    const collections = properties.filter(node => node.getAttribute('property') === 'belongs-to-collection');
    const seriesMeta = collections.find(node => refine(node, 'collection-type') === 'series')
      || (collections.length === 1 && !refine(collections[0], 'collection-type') ? collections[0] : null);
    const series = seriesMeta?.textContent.trim() || calibre('series') || '';
    const volume = (seriesMeta && refine(seriesMeta, 'group-position')) || calibre('series_index') || '';
    const description=named(metadata,'description')[0];
    const jacket=await jacketCopy(archive,opfPath,items);
    const summary=jacket || globalThis.BookMetadata.editorialText(description?.textContent);
    const attributed=Boolean(named(metadata,'publisher')[0]?.textContent.trim() && /(?:quatri[eè]me|4e) de couverture|(?:résumé|présentation|texte) de l[’']éditeur/i.test(summary));

    let cover = null;
    let coverArea = 0;
    const visited = new Set();
    let coverIssue = '';

    for (const entry of [declared, guide].filter(Boolean)) {
      const path = archivePath(opfPath, entry.getAttribute('href'));
      if (!path || visited.has(path)) continue;
      visited.add(path);
      let candidate;
      try {
        const item = items.find(item => archivePath(opfPath, item.getAttribute('href')) === path);
        const type = item?.getAttribute('media-type') || '';
        if (type === 'application/xhtml+xml' || type === 'image/svg+xml' || /\.(?:xhtml|html|svg)$/i.test(path)) {
          const wrapper = await readEntry(archive, path, 512 * 1024);
          if (wrapper) {
            const doc = readText(wrapper);
            const image = [...named(doc, 'img'), ...named(doc, 'image')][0];
            const imagePath = archivePath(path, image?.getAttribute('src') || image?.getAttribute('href') || image?.getAttribute('xlink:href'));
            if (imagePath) candidate = await readEntry(archive, imagePath, 24 * MiB);
          }
        } else if (!type || rasterTypes.has(type)) {
          candidate = await readEntry(archive, path, 24 * MiB);
        }
        const dimensions = candidate && imageSpec(candidate);
        const area = dimensions ? dimensions.width * dimensions.height : 0;
        if (candidate && area <= 48000000 && (!cover || area > coverArea) &&
            (!dimensions || Math.max(dimensions.width, dimensions.height) <= 16000)) {
          cover = candidate;
          coverArea = area;
        }
      } catch (error) {
        coverIssue = error.message;
      }
    }

    const dates = named(metadata, 'date');
    const event = node => (node.getAttribute('opf:event') || node.getAttributeNS('http://www.idpf.org/2007/opf', 'event') || '').toLowerCase();
    const published = dates.filter(node => event(node) === 'publication');
    const publicationDate = (published.length ? published : dates.filter(node => !event(node)))
      .reduce((value, node) => globalThis.BookMetadata.refineDate(value, node.textContent), '');
    return {type: 'EPUB', pageCount, analysisContext:await readingSample(archive,opf,opfPath), publisher: named(metadata,'publisher')[0]?.textContent.trim(),
      language: named(metadata,'language')[0]?.textContent.trim(), publicationDate, title, author, isbn, series, volume, summary, summarySource:jacket || attributed?'Éditeur · EPUB':'', subjects: named(metadata, 'subject').slice(0,100).map(node => node.textContent.trim().slice(0,160)).filter(Boolean), cover, coverIssue};
  }

  async function fromPdf(bytes, track) {
    const pdf = await getPdfEngine();
    const document = await bookDocument.openPdf(pdf, bytes, {
      isEvalSupported: false,
      useWasm: false,
      useWorkerFetch: false,
      useSystemFonts: true,
      isOffscreenCanvasSupported: false,
      maxImageSize: 40000000,
      canvasMaxAreaInBytes: 64000000,
    }, track);
    const metadata = await bookDocument.bounded(document.getMetadata(), 1600).catch(() => null);
    const clean = value => typeof value === 'string' ? value.trim() : '';
    const title = clean(metadata?.info?.Title);
    const author = clean(metadata?.info?.Author);
    const isbn = findIsbn(metadata?.metadata?.get('dc:identifier'));
    return {type: 'PDF', document, title, author, isbn, pageCount:globalThis.BookMetadata.editionPages(document.numPages),
      publicationDate:globalThis.BookMetadata.publicationDate(metadata?.metadata?.get('prism:publicationdate')),
      subjects: String(metadata?.info?.Keywords || '').slice(0,5000).split(/[,;]/).map(item => item.trim()).filter(Boolean), TextLayer: pdf.TextLayer};
  }

  function formatOf(bytes, hint = '') {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      // Un « .cbr » qui est en fait un ZIP se lit comme un CBZ.
      return /(?:^|\.)cb[zr]$/i.test(hint) ? 'CBZ' : 'EPUB';
    }
    if ([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07].every((byte, i) => bytes[i] === byte)) return 'CBR';
    if (utf8.decode(bytes.subarray(0, 1024)).includes('%PDF-')) return 'PDF';
    return '';
  }

  function imageSpec(bytes) {
    if (bytes.length < 24) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const word = (start, end) => utf8.decode(bytes.subarray(start, end));
    const image = (mime, width, height) => width > 0 && height > 0 ? {mime, width, height} : null;
    if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && word(12, 16) === 'IHDR') {
      return image('image/png', view.getUint32(16), view.getUint32(20));
    }
    if (word(0, 6) === 'GIF89a' || word(0, 6) === 'GIF87a') {
      return image('image/gif', view.getUint16(6, true), view.getUint16(8, true));
    }
    if (word(0, 4) === 'RIFF' && word(8, 12) === 'WEBP' && bytes.length >= 30) {
      const kind = word(12, 16);
      if (kind === 'VP8X') {
        return image('image/webp', 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16), 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16));
      }
      if (kind === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        return image('image/webp', view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
      }
      if (kind === 'VP8L' && bytes[20] === 0x2f) {
        const bits = view.getUint32(21, true);
        return image('image/webp', 1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
      }
      return null;
    }
    if (view.getUint16(0) === 0xffd8) {
      let pos = 2;
      while (pos + 4 < bytes.length) {
        if (bytes[pos++] !== 0xff) return null;
        while (bytes[pos] === 0xff) pos++;
        const code = bytes[pos++];
        if (code === 0xda || code === 0xd9 || pos + 2 > bytes.length) return null;
        const size = view.getUint16(pos);
        if (size < 2 || pos + size > bytes.length) return null;
        if (size >= 8 && code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code)) {
          return image('image/jpeg', view.getUint16(pos + 5), view.getUint16(pos + 3));
        }
        pos += size;
      }
    }
    return null;
  }

  function fit(width, height, max) {
    const scale = Math.min(1, max / Math.max(width, height));
    return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  }

  async function imageCanvas(bytes, edge = longEdge) {
    const spec = imageSpec(bytes);
    if (!spec) throw Error('Choisis une image JPEG, PNG, WebP ou GIF.');
    if (spec.width * spec.height > 48000000 || Math.max(spec.width, spec.height) > 12000) throw Error('Les dimensions de cette image sont trop grandes pour l’aperçu.');
    const source = await decodeImage(new Blob([bytes], {type: spec.mime}));
    try {
      const [width, height] = fit(source.width, source.height, edge);
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = width !== source.width || height !== source.height;
      if (ctx.imageSmoothingEnabled) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source.native || source, 0, 0, width, height);
      return canvas;
    } finally {
      source.close?.();
    }
  }

  async function renderPage(pdf, number, size, trackRender = () => {}, reader = null) {
    const page = await pdf.getPage(number);
    const bounds = page.getViewport({scale: 1});
    const viewport = page.getViewport({scale: size / Math.max(bounds.width, bounds.height)});
    if (Math.min(viewport.width, viewport.height) < 1 || !Number.isFinite(viewport.width + viewport.height)) throw Error('Cette page a des dimensions invalides.');
    const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
    const context = canvas.getContext('2d', {alpha:false});
    const possibleTitlePage = reader && (number <= 8 || /^(?:page de titre|page de garde|title page)$/u.test(editionLabel(reader.outlineLabel)));
    const task = page.render({canvas, canvasContext:context, viewport, background:'#FFFFFF',recordImages:Boolean(reader)});
    trackRender(task);
    await task.promise;
    if (!reader) return canvas;
    const result = document.createElement('div');
    result.className = 'pdf-page';
    result.style.setProperty('--pdf-ratio',String(canvas.width / canvas.height));
    result.append(canvas);
    try {
      const text = await page.getTextContent();
      if (!text.items.some(item => item.str?.trim())) { page.cleanup(); return result; }
      const layer = document.createElement('div');
      layer.className = 'textLayer';
      const pdfWidth = viewport.rotation % 180 ? viewport.rawDims.pageHeight : viewport.rawDims.pageWidth;
      layer.style.setProperty('--pdf-width', pdfWidth + 'px');
      layer.style.setProperty('--scale-round-x', '1px');
      layer.style.setProperty('--scale-round-y', '1px');
      result.append(layer);
      await new reader.TextLayer({textContentSource:text,container:layer,viewport}).render();
      try {
        const images = page.imageCoordinates || [];
        if (images.length && fullPdfIllustration(images)) return result;
        if (possibleTitlePage && pdfTitlePage(text.items,reader)) {
          const marks = adaptPdfPublisherMarks(context,images);
          if (marks) result.dataset.readerPublisherMarks = String(marks);
        } else decoratePdfChapter(result,context,viewport,text.items,reader.outlineLabel);
      } catch { /* Decorative changes must not affect the document or its selection layer. */ }
    } catch {
      result.querySelector('.textLayer')?.remove();
    }
    return result;
  }

  function cropRectangle({data, width, height}, targetWidth, targetHeight) {
    // Only a narrow, uniform four-sided dark frame qualifies as a removable scan border.
    const corners=[0,4*(width-1),4*width*(height-1),4*(width*height-1)];
    const darkFrame=corners.every(i=>data[i+3]>=248 && Math.max(data[i],data[i+1],data[i+2])<=24 &&
      [0,1,2].every(c=>Math.abs(data[i+c]-data[c])<=4));
    const background = (x, y) => {
      const i = 4 * (y * width + x);
      if (darkFrame) return data[i+3]>=248 && Math.max(Math.abs(data[i]-data[0]),Math.abs(data[i+1]-data[1]),Math.abs(data[i+2]-data[2]))<=5;
      return data[i + 3] <= 10 || (data[i] >= 248 && data[i + 1] >= 248 && data[i + 2] >= 248);
    };
    const blank = (length, visit) => {
      let marks = 0;
      for (let position = 0; position < length; position++) {
        if (!visit(position) && ++marks > Math.floor(length * 0.004)) return false;
      }
      return true;
    };
    const run = (length, check) => {
      let n = 0;
      const max = Math.floor(length * 0.24);
      while (n < max && check(n)) n++;
      return n < max ? n : 0;
    };
    const left = run(width, x => blank(height, y => background(x, y)));
    const right = run(width, x => blank(height, y => background(width - 1 - x, y)));
    const across = width - left - right;
    const top = run(height, y => blank(across, x => background(x + left, y)));
    const bottom = run(height, y => blank(across, x => background(x + left, height - 1 - y)));
    if (darkFrame && (!left || !right || !top || !bottom ||
        Math.max(left,right)>width*.08 || Math.max(top,bottom)>height*.08 ||
        Math.max(left,right)>2*Math.min(left,right) || Math.max(top,bottom)>2*Math.min(top,bottom))) {
      return {x:0,y:0,width:targetWidth,height:targetHeight};
    }
    const x = Math.round(left * targetWidth / width);
    const y = Math.round(top * targetHeight / height);
    const croppedWidth = targetWidth - x - Math.round(right * targetWidth / width);
    const croppedHeight = targetHeight - y - Math.round(bottom * targetHeight / height);
    return {x, y, width: croppedWidth, height: croppedHeight};
  }

  function trimCover(source) {
    const {width, height} = source;
    const context = source.getContext('2d');
    const pixels = context.getImageData(0, 0, width, height);
    const area = cropRectangle(pixels, width, height);
    if (!area.x && !area.y && area.width === source.width && area.height === source.height) return source;
    const target = createCanvas(area.width, area.height);
    target.getContext('2d').putImageData(context.getImageData(area.x, area.y, area.width, area.height),0,0);
    return target;
  }

  return {openEpub, fromEpub, readEditionPages, editionPages, fromPdf, findIsbn, formatOf, imageCanvas, imageSpec, renderPage, cropRectangle, trimCover, longEdge};
}

// Earlier previews let users change the status of sample books, which saved these IDs locally.
const exampleBookIds = new Set([
  'public-0', 'public-1', 'public-2', 'public-3', 'public-4', 'public-5',
  'public-6', 'public-7', 'public-8', 'public-9', 'public-10', 'public-11',
  'example-0', 'example-1', 'example-2', 'example-3', 'example-yakuzas-2',
]);

async function loadLibraryStorage(root, storage) {
  const loading = root.querySelector('[data-storage-loading]');
  const recovery = root.querySelector('[data-storage-recovery]');
  const message = root.querySelector('[data-storage-recovery-message]');
  const retry = root.querySelector('[data-storage-retry]');
  const label = root.querySelector('[data-storage-retry-label]');

  for (;;) {
    try {
      const initial = await storage.load();
      loading.hidden = recovery.hidden = true;
      return initial;
    } catch (error) {
      root.dataset.storageState = 'unavailable';
      loading.hidden = true;
      recovery.hidden = false;
      message.textContent = error?.name === 'StorageBlockedError'
        ? 'Un autre onglet utilise le stockage de la bibliothèque. Ferme les autres onglets d’Entre les pages et réessaie.'
        : 'Le navigateur n’a pas pu accéder aux données de ta bibliothèque.';
      retry.disabled = false;
      label.textContent = 'Réessayer';
      window.lucide?.createIcons?.();
      await new Promise(resolve => retry.addEventListener('click', resolve, {once: true}));
      retry.disabled = true;
      label.textContent = 'Vérification…';
    }
  }
}

async function activateLibrary(root) {
  const find = (selector, parent = root) => parent.querySelector(selector);
  const all = (selector, parent = root) => [...parent.querySelectorAll(selector)];
  const {genres, families, unassigned} = JSON.parse(find('[data-catalogue]').textContent);
  const storage = typeof createReadingStorage === 'function' ? createReadingStorage(exampleBookIds) : createLibraryStorage();
  const alert = find('[data-storage-alert]');
  function showStorageError() {
    alert.hidden = false;
    alert.textContent = 'Le navigateur n’a pas pu enregistrer les données. Vérifie son espace de stockage et réessaie.';
  }
  const initial = await loadLibraryStorage(root, storage);
  const preferences = initial.preferences;
  let folders = initial.folders ?? [];
  const books = initial.books.filter(book => !exampleBookIds.has(book.id));
  const releaseWatch=EbookReleases.mount({
    // Toujours la même liste, jamais une copie : la veille reconnaît à elle son calcul déjà fait (elle écarte elle-même les chapitres en scan).
    root, storage, books:()=>books, api:EbookReleases.accountApi(compteLecture),
    changed:()=>{
      // Les tomes en français et les sorties viennent de la veille : l'Accueil se redessine quand elle change.
      if(!accueil.hidden && scope === 'home' && other.hidden) renderAccueil(true);
      discoveryPage.render();
      if(!other.hidden && other.dataset.view === 'settings') settingsApi?.refresh();
      refreshNavNews();
    }
  });
  const collator = new Intl.Collator('fr', {sensitivity: 'base', numeric: true});
  // Sans accents ni majuscules ; gardé en mémoire, car les mêmes noms reviennent des milliers de fois (filtres, tris).
  const keys = new Map();
  const key = value => {
    let simple = keys.get(value);
    if (simple === undefined) {
      if (keys.size > 8000) keys.clear();
      simple = value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replaceAll('œ','oe').replace(/[’']/g, ' ').trim();
      keys.set(value, simple);
    }
    return simple;
  };
  // Une même autrice écrite de deux façons (« C. S. Quill » et « C.S. Quill », « Eny Heli » et « Heli Eny ») : un seul nom, sans toucher aux fiches.
  const people = new Map();
  const person = value => {
    let id = people.get(value);
    if (id === undefined) {
      if (people.size > 3000) people.clear();
      id = key(value).replace(/\s+(?:et|and)\s+/g, ' ').replace(/(?<!\p{L})(\p{L})\.\s*/gu, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').sort().join(' ');
      people.set(value, id);
    }
    return id;
  };
  // Ordre A–Z : « Le », « La », « The »… ne comptent pas (« À », avec son accent, est un vrai mot du titre).
  // La ponctuation du début non plus : « (Blue)rnout » est à B.
  const filed = title => (title.replace(/^[^\p{L}\p{N}]+/u, '') || title).replace(/^(?:l[’']|(?:les?|la|une?|des|the|an?)\s+)(?=\S)/i, '');
  const byTitle = (a, b) => collator.compare(filed(a), filed(b)) || collator.compare(a, b);
  const letterOf = name => /[a-z]/.exec(key(name).match(/[\p{L}\p{N}]/u)?.[0] ?? '')?.[0].toUpperCase() ?? '#';
  const unique = values => [...new Map(values.map(value => [key(value), value])).values()];
  const genreByName = new Map(genres.map(genre => [genre.name, genre]));
  const subgenresOf = genre => unique([...genre.groups.flatMap(id => families[id]), ...genre.observed]);
  const allSubgenres = unique([...Object.values(families).flat(), ...genres.flatMap(genre => genre.observed), ...unassigned]);
  const sorted = values => [...values].sort(collator.compare);
  const statuses = ['À lire', 'En cours', 'En pause', 'Terminé', 'Abandonné'];
  // Ma bibliothèque a deux vues, Romans et Mangas, choisies par l'interrupteur sous les onglets
  // (validé avec la lectrice le 16 décembre). La vue reste sur l'appareil ; l'Accueil et Découverte n'en dépendent pas.
  const libraryKindStore = 'elp-bibliotheque-vue';
  let libraryKind = 'romans';
  try { if (localStorage.getItem(libraryKindStore) === 'mangas') libraryKind = 'mangas'; } catch {}
  // Même règle que isManga dans manga-serie.js (format CBZ/CBR, ou un genre manga, sceaux compris),
  // utilisée tant que ce module n'est pas encore chargé.
  const mangaGenreNames = new Set(['manga', 'kodomo', 'shonen', 'shojo', 'seinen', 'josei', 'yuri', 'boys love', 'manhwa', 'manhua', 'bl', 'webtoon']);
  const mangaNorm = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Chapitre en scan (choix de la lectrice, 20 déc.) : il vit dans la fiche de sa série (onglet Chapitres) et se lit comme un tome,
  // mais n'est jamais compté comme un livre ou un tome (bibliothèque, pile, Bilans, Succès, Mon année, Découverte).
  const isScanChapter = book => Number(book?.scanChapter) > 0;
  // Une série dont la bibliothèque n'a que des chapitres reste visible, avec ses chapitres.
  // Les spin-off d'un livre unique se rangent avec lui (reading-status.js).
  sagaLinks.use(() => books);
  let tomeSagasMemo = null;
  function tomeSagas() {
    const now = performance.now();
    if (tomeSagasMemo && tomeSagasMemo.length === books.length && now - tomeSagasMemo.at < 400) return tomeSagasMemo.set;
    const set = new Set(books.filter(book => !isScanChapter(book) && book.saga).map(book => key(String(book.saga).trim())));
    tomeSagasMemo = {length: books.length, at: now, set};
    return set;
  }
  const hiddenChapter = (book, sagas = tomeSagas()) => isScanChapter(book) && sagas.has(key(String(book.saga || '').trim()));
  const withoutChapters = list => list.filter(book => !isScanChapter(book));
  function isMangaBook(book) {
    const shared = globalThis.ElpMangaSerie?.isManga;
    if (shared) return shared(book);
    if (/^(cbz|cbr)$/i.test(String(book?.format || ''))) return true;
    return (Array.isArray(book?.genres) ? book.genres : []).some(genre => mangaGenreNames.has(mangaNorm(genre)));
  }
  function libraryKindApplies() {
    return inLibraryCatalogue() || inCoverGallery();
  }
  const inLibraryKind = book => !hiddenChapter(book) && (!libraryKindApplies() || isMangaBook(book) === (libraryKind === 'mangas'));
  const kindText = (books, romans, mangas) => !libraryKindApplies() ? books : libraryKind === 'mangas' ? mangas : romans;
  const libraryLists = {
    all: {
      title: 'Ma bibliothèque', action: 'Afficher tous mes livres', back: 'Revenir à ma bibliothèque',
      get empty() { return kindText('Aucun livre dans la bibliothèque.', 'Aucun roman dans la bibliothèque.', 'Aucun manga dans la bibliothèque.'); },
      get emptyDescription() { return kindText('Ajoute ton premier livre à ta bibliothèque.', 'Ajoute ton premier roman à ta bibliothèque.', 'Ajoute ton premier manga à ta bibliothèque.'); },
      includes: () => true,
    },
    pile: {
      title: 'Ma pile à lire', action: 'Ouvrir ma pile à lire', back: 'Revenir à ma pile à lire',
      get empty() { return kindText('Aucun livre dans la pile à lire pour le moment.', 'Aucun roman dans la pile à lire pour le moment.', 'Aucun manga dans la pile à lire pour le moment.'); },
      get emptyDescription() { return kindText('Ajoute un livre à ta pile à lire.', 'Ajoute un roman à ta pile à lire.', 'Ajoute un manga à ta pile à lire.'); },
      includes: book => book.status === 'À lire',
    },
    finished: {
      get title() { return kindText('Mes livres lus', 'Mes romans lus', 'Mes mangas lus'); },
      action: 'Afficher mes livres lus', back: 'Revenir à mes livres lus',
      get empty() { return kindText('Aucun livre lu pour le moment.', 'Aucun roman lu pour le moment.', 'Aucun manga lu pour le moment.'); },
      get emptyDescription() { return kindText('Les livres que tu marques comme terminés apparaîtront ici.', 'Les romans que tu marques comme terminés apparaîtront ici.', 'Les mangas que tu marques comme terminés apparaîtront ici.'); },
      includes: book => book.status === 'Terminé',
    },
    priority: {
      title: 'En tête de ma pile',
      get empty() { return kindText('Aucun livre à lire en priorité.', 'Aucun roman à lire en priorité.', 'Aucun manga à lire en priorité.'); },
      includes: isPriorityBook,
    },
    'read-favorites': {
      title: 'Mes coups de cœur',
      get empty() { return kindText('Aucun livre lu marqué comme coup de cœur.', 'Aucun roman lu marqué comme coup de cœur.', 'Aucun manga lu marqué comme coup de cœur.'); },
      includes: book => book.status === 'Terminé' && book.coupDeCoeur === true,
    },
    sagas: {title:'Mes sagas', empty:'Aucune saga pour le moment.', includes:book => Boolean(sagaGroup(book))},
    favorites: {title: 'Coups de cœur', includes: book => book.coupDeCoeur === true},
  };
  function isPriorityBook(book) {
    return book.status === 'À lire' && book.readingPriority === 'En premier';
  }
  const criteria = [
    {label: 'Genre et sous-genre', icon: 'tags', kinds: ['genre', 'subgenre']},
    {label: 'Tropes', icon: 'bookmark', kinds: ['trope']},
    {label: 'Statut de lecture', icon: 'book-open', kinds: ['status']},
    {label: 'Auteur et autrice', icon: 'user-round', kinds: ['author']},
  ];
  const options = {
    genre: sorted(genres.map(genre => genre.name)), subgenre: sorted(allSubgenres),
    trope: sorted(unique(books.flatMap(book => book.tropes))), status: statuses, priority: ['Plus tard', 'Bientôt', 'En premier'], author: sorted(unique(books.map(book => book.author).filter(Boolean))),
  };
  const tagFields = ['genres', 'subgenres', 'tropes'];
  const TAG_RECENT_LIMIT = 8;
  const initialTagBooks = [...books].sort((a,b)=>(b.addedAt ?? b.updatedAt ?? 0)-(a.addedAt ?? a.updatedAt ?? 0));
  const tagKey = value => key(value).replace(/[-']/g, ' ').replace(/\s+/g, ' ');
  function recentTagLabels(values) {
    const seen = new Set();
    return values.filter(value=>{
      if(typeof value!=='string'||!value.trim())return false;
      const normalized=tagKey(value);
      if(seen.has(normalized))return false;
      seen.add(normalized);
      return true;
    }).slice(0,TAG_RECENT_LIMIT);
  }
  const recentTags = Object.fromEntries(tagFields.map(field=>[
    field, recentTagLabels(Array.isArray(preferences.recentTags?.[field])
      ? preferences.recentTags[field] : initialTagBooks.flatMap(book=>book[field] ?? []))
  ]));
  // Ses étiquettes classées par usage : les plus présentes dans sa bibliothèque d'abord, un léger bonus pour les plus récentes.
  // Une étiquette qu'aucun livre ne porte plus disparaît des suggestions.
  function rankedTags(field) {
    const counts = new Map(), spellings = new Map();
    for (const book of books) for (const value of book[field] ?? []) {
      if (typeof value !== 'string' || !value.trim()) continue;
      const id = tagKey(value).replace(/\s+(?:x|\/|&)\s+/g, ' x ');
      counts.set(id, (counts.get(id) || 0) + 1);
      const variants = spellings.get(id) || new Map();
      variants.set(value, (variants.get(value) || 0) + 1);
      spellings.set(id, variants);
    }
    const order = new Map((recentTags[field] || []).map((value, index) => [tagKey(value).replace(/\s+(?:x|\/|&)\s+/g, ' x '), index]));
    const score = id => counts.get(id) + (order.has(id) ? (TAG_RECENT_LIMIT - order.get(id)) / 4 : 0);
    return [...counts.keys()].sort((a, b) => score(b) - score(a))
      .map(id => [...spellings.get(id)].sort((a, b) => b[1] - a[1])[0][0]);
  }
  // Genres, sous-genres et tropes (17 déc.) : ceux qu'elle a supprimés des propositions ne sont plus proposés
  // (suggestions, recherche, remplissage automatique) ; ses fiches les gardent. « Remplacer par… » change ses fiches.
  const tagStore = createTagStore({
    books: () => books,
    shared: {get: name => globalThis.ElpSharedPreferences?.get(name), put: (name, value) => globalThis.ElpSharedPreferences?.put(name, value)},
    async saveBook(book, patch) {
      const updated = {...book, ...patch};
      await storage.putBook(updated);
      Object.assign(book, updated);
    },
    onChange(kind) {
      if (kind === 'replace') options.trope = sorted(unique(books.flatMap(book => book.tropes ?? [])));
    },
  });
  const tagUi = createTagUi(root);
  // Le volet du bas sert aussi au formulaire « Sans fichier » (tomes, dates) : sans-fichier.js le trouve ici.
  globalThis.ElpVolet = tagUi.sheet;
  globalThis.ElpToast = text => tagUi.toastIn(null)(text);
  const bookTagOptions = {
    get genres() { return tagStore.visible('genres', options.genre); },
    get subgenres() { return tagStore.visible('subgenres', options.subgenre); },
    get tropes() { return tagStore.visible('tropes', options.trope); },
    ranked: field => tagStore.visible(field, rankedTags(field)),
    suggestions: (field, genre) => suggestBookTags(books, field, genre, tagStore.hiddenKeys(field)),
    used: field => tagStore.visible(field, uniqueBookTags(books.flatMap(book => book[field] ?? []))),
    isHidden: (field, label) => tagStore.isHidden(field, label),
    visible: (field, labels) => tagStore.visible(field, labels),
    manage: {store: tagStore, ui: tagUi},
    // Ses propres notes sur d'autres livres : l'analyse s'en sert pour noter comme elle (noirceur, piment, humeurs).
    examples: ()=>{
      const rated = books.filter(book=>Number.isInteger(book.promesse?.noirceur) && book.title && (book.promesse?.humeur?.length || 0) > 0)
        .sort((a, b)=>Number(b.updatedAt ?? b.addedAt ?? 0)-Number(a.updatedAt ?? a.addedAt ?? 0));
      const groups = new Map();
      for (const book of rated) { const key = tagKey(book.genres?.[0] || ''); groups.set(key, [...(groups.get(key) || []), book]); }
      const picked = [];
      while (picked.length < 15 && [...groups.values()].some(list=>list.length)) for (const list of groups.values()) if (list.length && picked.length < 15) picked.push(list.shift());
      return picked.map(book=>({titre: book.title, autrice: book.author || '', genre: book.genres?.[0] || '', sousGenres: (book.subgenres || []).slice(0, 3),
        noirceur: book.promesse.noirceur, piment: Number.isInteger(book.promesse.spice) ? book.promesse.spice : null,
        humeur: book.promesse.humeur || [], emotions: book.promesse.emotions || []}));
    },
  };
  function rememberBookTags(book, previous) {
    let changed = false;
    for(const field of tagFields){
      const existing = new Set((previous?.[field] ?? []).map(tagKey));
      const used = (book[field] ?? []).filter(value=>!existing.has(tagKey(value)));
      if(!used.length)continue;
      recentTags[field]=recentTagLabels([...used.reverse(),...recentTags[field]]);
      changed=true;
    }
    if(changed)savePreferences().catch(showStorageError);
  }
  const emptyFilters = () => Object.fromEntries(Object.keys(options).map(kind => [kind, []]));
  const copy = filters => Object.fromEntries(Object.entries(filters).map(([kind, values]) => [kind, [...values]]));
  const countFilters = filters => Object.values(filters).filter(values => values.length).length;
  const organisePopover = find('[data-organise-popover]');
  const removalItems = find('[data-removal-items]');
  const removalGrid = find('[data-removal-grid]');
  const removeCount = find('[data-removal-count]');
  const removalSummary = find('[data-removal-summary]');
  const removalNote = find('[data-removal-folder-note]');
  const removalError = find('[data-removal-error]');
  const removalTrack = find('[data-removal-track]');
  const removalThumb = find('[data-removal-thumb]');
  const removalSelection = new Map();
  let removing = false;
  let removalDrag;
  let removalRequest;
  const organiseButton = find('[data-window-choice="organiser"]');
  const folderButton = find('[data-create-folder]');
  const filterNotice = find('[data-filter-notice]');
  const search = find('[data-library-search]');
  // Toute la pastille de recherche ouvre le clavier : la loupe et le bord autour du champ aussi.
  search.closest('.search')?.addEventListener('click', event => {
    if (!event.target.closest('input, button')) search.focus();
  });
  const sidebar = find('.library-sidebar');
  const sidebarLayer = find('[data-sidebar-layer]');
  const libraryMain = find('.library-main');
  const sidebarToggle = find('[data-window-choice="menu"]');
  const exitDialog = find('[data-exit-dialog]');
  const libraryTitle = find('[data-sb-tab-head]', sidebar);
  const libraryContent = find('[data-library-content]');
  const genreHeading = find('.genre-heading');
  const tabRow = find('[data-library-tabs]');
  const tabs = all('[data-library-tab]', tabRow);
  const listAccess = find('[data-open-collection-list]');
  const listAccessLabel = find('[data-collection-list-label]', listAccess);
  const grid = find('[data-genre-grid]');
  const results = find('[data-results]');
  const statusNotice = find('[data-status-notice]');
  const bookList = find('[data-book-list]');
  const discovery = find('[data-library-discovery]');
  const resultsHome = results.parentElement;
  const resultsHeader = find('[data-results-header]');
  const searchEmpty = find('[data-search-empty]');
  const searchNear = find('[data-search-near]');
  const searchNearLine = find('p', searchNear);
  const searchNearAsk = find('button', searchNear);
  const other = find('[data-other-view]');
  const otherBody = find('[data-other-body]');
  const addBookPage = find('[data-add-book-page]');
  const addBook = find('[data-view-choice="add"]');
  const catalogueView = find('[data-catalogue-view]');
  const catalogueTitle = find('#bibliotheque-app-catalogue-title');
  const catalogueSearchForm = find('[data-catalogue-search-form]');
  const bookSortChoices = all('[data-book-sort]');
  const catalogueSearch = find('[data-catalogue-search]');
  const catalogueCount = find('[data-catalogue-count]');
  const catalogueOutput = find('[data-catalogue-books]');
  const catalogueBack = find('[data-catalogue-back]');
  let balancesApi = null;
  let settingsApi = null, settingsRestoring = false;
  const settingsState = {};
  const favoriteControl = find('[data-catalogue-favorite-template]').content.cloneNode(true);
  const catalogueFavorite = find('[data-catalogue-favorite]', favoriteControl);
  const favoriteCategory = {label: 'Coups de cœur', icon: 'heart', kinds: []};
  const filterCategories = [...criteria, favoriteCategory];
  const catalogueNoResults = find('[data-catalogue-no-results]');
  const catalogueEmptyList = find('[data-catalogue-empty-list]');
  const catalogueFavoritesEmpty = find('[data-catalogue-favorites-empty]');
  const saveCatalogueFilter = find('[data-save-catalogue-filter]');
  const catalogueFilterNotice = find('[data-catalogue-filter-notice]');
  const scrollTopButton = find('[data-library-scroll-top]');
  const destinations = find('.library-destinations');
  const collections = [{name: 'Mes prochaines lectures', ids: books.filter(book => book.status === 'À lire').map(book => book.id)}];
  const filterLabelOrder = ['genre', 'subgenre', 'status', 'trope', 'author'];
  // Critères ajoutés le 28 décembre (library-panels.js) : ils n'entrent dans la signature d'un filtre que s'ils servent,
  // pour que les filtres déjà enregistrés gardent la leur.
  const extraFilterKinds = globalThis.ElpLibraryPanels?.EXTRA_KINDS ?? [];
  const extraSignature = filters => extraFilterKinds.filter(kind => filters[kind]?.length).map(kind => [kind, ...[...filters[kind]].sort()]);
  const savedFilters = [{genre: ['Romantasy'], subgenre: [], trope: ['Slow burn'], status: ['À lire'], author: []}];
  // Dire au navigateur que l'app gère elle-même Clair et Nuit : sinon le mode sombre automatique
  // de Chrome ou de Samsung Internet repeint certaines zones (fond lavande de la barre…).
  const schemeMeta = document.querySelector('meta[name="color-scheme"]');
  function setTheme(theme) {
    root.dataset.theme = theme;
    schemeMeta?.setAttribute('content', theme === 'dark' ? 'dark' : 'only light');
    document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'only light';
    root.querySelector('[data-theme-switch]')?.setAttribute('aria-checked', String(theme === 'dark'));
  }
  // Barre latérale : l'interrupteur Clair/Nuit au bout de la ligne Réglages.
  root.querySelector('[data-theme-switch]')?.addEventListener('click', () => {
    setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    savePreferences().catch(showStorageError);
  });
  // Le mot « Nuit » devant l'interrupteur se touche aussi.
  root.querySelector('[data-theme-label]')?.addEventListener('click', () => root.querySelector('[data-theme-switch]')?.click());
  setTheme(preferences.theme === 'dark' ? 'dark' : 'light');
  if (Array.isArray(preferences.savedFilters)) savedFilters.splice(0, savedFilters.length, ...preferences.savedFilters);
  // Nom donné à un filtre enregistré (Réglages · Filtres enregistrés), rangé à part selon ses critères.
  const filterSignature = filters => JSON.stringify([...[...filterLabelOrder, 'priority'].map(kind => [...(filters[kind] ?? [])].sort()), ...extraSignature(filters)]);
  const filterNames = preferences.filterNames && typeof preferences.filterNames === 'object' ? {...preferences.filterNames} : {};
  const DEFAULT_ANNUAL_READING_GOAL = 30;
  const validReadingGoal = goal => Number.isSafeInteger(goal) && goal > 0;
  let annualReadingGoal = validReadingGoal(preferences.annualReadingGoal)
    ? preferences.annualReadingGoal : DEFAULT_ANNUAL_READING_GOAL;
  // Objectif des mangas, en tomes (Bilans, 16 décembre) : pas de valeur au départ, c'est la lectrice qui le fixe.
  let annualMangaGoal = validReadingGoal(preferences.annualMangaGoal) ? preferences.annualMangaGoal : 0;
  // L'objectif de chaque année reste gardé : « Ton année 2026 » est jugée sur celui de 2026, même s'il change en janvier (lot 1).
  let goalChosen = validReadingGoal(preferences.annualReadingGoal);
  let yearGoals = preferences.yearGoals && typeof preferences.yearGoals === 'object' ? {...preferences.yearGoals} : {};
  function rememberYearGoals() {
    const year = String(new Date().getFullYear()), saved = yearGoals[year];
    if (!goalChosen || (saved?.annualReadingGoal === annualReadingGoal && (saved?.annualMangaGoal || 0) === annualMangaGoal)) return false;
    yearGoals = {...yearGoals, [year]: {annualReadingGoal, ...(annualMangaGoal ? {annualMangaGoal} : {})}};
    return true;
  }
  const goalsOf = year => year !== new Date().getFullYear() && yearGoals[year] || {annualReadingGoal, annualMangaGoal};

  let activeLibraryTab = tabs.some(tab => tab.dataset.libraryTab === preferences.activeLibraryTab)
    ? preferences.activeLibraryTab : 'all';
  let applied = emptyFilters();
  let draft = emptyFilters();
  let ownOrder = [...genres];
  if (Array.isArray(preferences.genreOrder)) {
    const positions = new Map(preferences.genreOrder.map((name, rank) => [name, rank]));
    ownOrder.sort((a, b) => (positions.get(a.name) ?? Infinity) - (positions.get(b.name) ?? Infinity));
  }
  function savePreferences() {
    rememberYearGoals();
    return storage.putPreferences({
      theme: root.dataset.theme,
      genreOrder: ownOrder.map(genre => genre.name),
      savedFilters: savedFilters.map(copy),
      activeLibraryTab,
      genreSort: sort,
      bookSort,
      librarySorts,
      annualReadingGoal,
      ...(annualMangaGoal ? {annualMangaGoal} : {}),
      ...(Object.keys(yearGoals).length ? {yearGoals} : {}),
      recentTags,
      filterNames,
    });
  }
  let sort = preferences.genreSort === 'alpha' ? 'alpha' : 'custom';
  let bookSort = ['title', 'added', 'release', 'priority', 'read'].includes(preferences.bookSort) ? preferences.bookSort : 'author';
  // Ma bibliothèque : chaque onglet (Tous, Pile, Lus ; romans, mangas) garde son propre tri.
  let librarySorts = preferences.librarySorts && typeof preferences.librarySorts === 'object' ? {...preferences.librarySorts} : {};
  // Réglages partagés entre les appareils du compte : rythme de lecture et recherches récentes passent aussi par là.
  const sharedPreferences = {...preferences};
  let paceTimer = 0;
  globalThis.ElpSharedPreferences = {
    get: name => sharedPreferences[name],
    put(name, value) {
      const seen = {[name]: sharedPreferences[name]};
      sharedPreferences[name] = value;
      const send = () => { clearTimeout(paceTimer); paceTimer = 0; storage.putPreferences({readingPace: sharedPreferences.readingPace}).catch(() => {}); };
      // Le rythme change à chaque page : envoyé au plus une fois toutes les 20 secondes.
      if (name === 'readingPace') { if (!paceTimer) paceTimer = setTimeout(send, 20000); return; }
      storage.putPreferences({[name]: value}, seen).catch(() => {});
    },
    flush() { if (paceTimer) { clearTimeout(paceTimer); paceTimer = 0; storage.putPreferences({readingPace: sharedPreferences.readingPace}).catch(() => {}); } },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) globalThis.ElpSharedPreferences.flush(); });
  // Réglages arrivés d'un autre appareil : appliqués tout de suite. Rend true si quelque chose a changé.
  function applySharedPreferences(next) {
    if (!next || typeof next !== 'object') return false;
    let changed = false;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if ((next.theme === 'dark' || next.theme === 'light') && next.theme !== root.dataset.theme) { setTheme(next.theme); changed = true; }
    if (next.yearGoals && typeof next.yearGoals === 'object') yearGoals = {...yearGoals, ...next.yearGoals};
    if (validReadingGoal(next.annualReadingGoal)) goalChosen = true;
    if (validReadingGoal(next.annualReadingGoal) && next.annualReadingGoal !== annualReadingGoal) { annualReadingGoal = next.annualReadingGoal; changed = true; }
    if (validReadingGoal(next.annualMangaGoal) && next.annualMangaGoal !== annualMangaGoal) { annualMangaGoal = next.annualMangaGoal; changed = true; }
    if (Array.isArray(next.savedFilters) && !same(next.savedFilters, savedFilters)) { savedFilters.splice(0, savedFilters.length, ...next.savedFilters.map(copy)); changed = true; }
    if (Array.isArray(next.genreOrder) && !same(next.genreOrder, ownOrder.map(genre => genre.name))) {
      const positions = new Map(next.genreOrder.map((name, rank) => [name, rank]));
      ownOrder.sort((a, b) => (positions.get(a.name) ?? Infinity) - (positions.get(b.name) ?? Infinity));
      changed = true;
    }
    if ((next.genreSort === 'alpha' || next.genreSort === 'custom') && next.genreSort !== sort) { sort = next.genreSort; changed = true; }
    if (['author', 'title', 'added', 'release', 'priority', 'read'].includes(next.bookSort) && next.bookSort !== bookSort) { bookSort = next.bookSort; changed = true; }
    if (next.librarySorts && typeof next.librarySorts === 'object' && !same(next.librarySorts, librarySorts)) { librarySorts = {...next.librarySorts}; changed = true; }
    if (next.recentTags && typeof next.recentTags === 'object') {
      for (const field of Object.keys(recentTags)) {
        if (Array.isArray(next.recentTags[field]) && !same(next.recentTags[field], recentTags[field])) { recentTags[field] = next.recentTags[field]; changed = true; }
      }
    }
    // Rythme de lecture : le plus récent gagne. Une copie plus ancienne revenue du serveur ne remplace pas
    // les dernières pages lues sur cet appareil (elles partent avec le prochain envoi).
    if (next.readingPace && typeof next.readingPace === 'object' && !((Number(sharedPreferences.readingPace?.at) || 0) > (Number(next.readingPace.at) || 0))) {
      sharedPreferences.readingPace = next.readingPace;
      try { localStorage.setItem('elp-rythme-lecture-v1', JSON.stringify(next.readingPace)); } catch {}
    }
    // Genres, sous-genres et tropes retirés des propositions : la même liste sur tous les appareils.
    if (next.hiddenTags && typeof next.hiddenTags === 'object' && !same(next.hiddenTags, sharedPreferences.hiddenTags)) {
      sharedPreferences.hiddenTags = next.hiddenTags;
      changed = true;
    }
    // Séries de manga (résumé, sceau, arcs, avis) : même fiche sur tous les appareils.
    if (next.mangaSeries && typeof next.mangaSeries === 'object' && !same(next.mangaSeries, sharedPreferences.mangaSeries)) {
      sharedPreferences.mangaSeries = next.mangaSeries;
      changed = true;
    }
    // Mes succès (défis créés, badges déjà fêtés) : même état sur tous les appareils.
    if (next.succes && typeof next.succes === 'object' && !same(next.succes, sharedPreferences.succes)) {
      sharedPreferences.succes = next.succes;
      changed = true;
    }
    if (Array.isArray(next.recentSearches)) {
      sharedPreferences.recentSearches = next.recentSearches;
      try { localStorage.setItem('elp-recherches-recentes', JSON.stringify(next.recentSearches.slice(0, 3))); } catch {}
    }
    if (next.readerProfile) sharedPreferences.readerProfile = next.readerProfile;
    if (next.filterNames && typeof next.filterNames === 'object' && !same(next.filterNames, filterNames)) {
      for (const name of Object.keys(filterNames)) delete filterNames[name];
      Object.assign(filterNames, next.filterNames);
      changed = true;
    }
    return changed;
  }
  const folderTrail = [];
  const libraryTools = find('[data-library-tools]');
  const libraryToolsMenu = find('[data-library-tools-menu]');
  const arrangeStrip = find('[data-library-arrange-strip]');
  const arrangeBar = find('[data-library-arrange-bar]');
  const arrangeCovers = find('[data-arrange-covers]');
  const arrangeText = find('[data-arrange-text]');
  const arrangeClear = find('[data-arrange-clear]');
  const arrangeDone = find('[data-arrange-done]');
  const renameDialog = find('[data-rename-dialog]');
  const renameInput = find('[data-rename-input]', renameDialog);
  const renameError = find('[data-rename-error]', renameDialog);
  const renameSave = find('[data-rename-save]', renameDialog);
  // 'move' : ranger des livres ; 'rename' : renommer des dossiers.
  let libraryOrganising = '';
  let librarySaving = false;
  const libraryFolderPath = find('[data-library-folder-path]');
  const catalogues = new Map(['all', 'pile', 'finished', 'favorites', 'sagas', 'genre', 'priority', 'read-favorites'].map(view => [view, {
    sort: bookSort,
    expandedSagas: new Map(),
  }]));
  let favoritesOnly = false;
  let openWindow = '';
  const bookHost = find('[data-saved-book-host]');
  let disposeBook = null;
  function dismissBook() {
    if (!disposeBook) return;
    disposeBook();
    disposeBook = null;
    bookHost.hidden = true;
    root.removeAttribute('data-book-open');
  }
  let scope = 'home';
  let selectedGenre = null;
  let collection = null;
  let restoreFocus = null;
  let catalogueReturn = null;
  let libraryBookReturn = null;
  let categoryReturnTop = 0;
  const discoveryPage = Decouverte.mount({
    root, el, button, icon, announce, refreshIcons, key, emptyFilters,
    list: releaseWatch.discoveries, hide: releaseWatch.hideDiscovery, undo: releaseWatch.restoreDiscovery,
    removedList: releaseWatch.removedDiscoveries, library: () => withoutChapters(books),
    follow: releaseWatch.follow, following: releaseWatch.has,
    correct: releaseWatch.correctDiscovery, authorSettings: releaseWatch.authorSettings,
    seenKey: 'elp-decouverte-vu-' + compteLecture.owner,
    storeSearch: async (q, signal) => {
      // Même chemin que l'ajout d'un livre : le serveur d'abord, les catalogues publics depuis l'appareil sinon.
      let found;
      try {
        const {data, error} = await compteLecture.db.functions.invoke('catalogue', {body: {action: 'catalogue', params: {q}}, signal});
        if (!error && Array.isArray(data?.books) && data.books.length) found = data.books;
      } catch (error) { if (signal.aborted) throw error; }
      if (!found) {
        const {createCatalogue} = await import('./catalogue-engine.js?v=edition-officielle-1');
        found = (await createCatalogue([], signal).search(new URLSearchParams({q}))).books;
      }
      return found.map((book, index) => {
        const parsed = BookMetadata.separateTitle({title: book.title, series: book.series || book.saga || '', volume: book.volume});
        return {
          ...book, id: 'librairie-' + index + '-' + (book.id || book.title), title: parsed.title || book.title,
          saga: book.series || book.saga || '', volume: book.volume ?? parsed.volume,
          coverData: book.coverData || BookMetadata.coverUrl(book.image) || '',
          summary: BookMetadata.editorialText(book.summary) || '',
          publicationDate: BookMetadata.publicationDate(book.publicationDate || book.publishedDate),
        };
      });
    },
    sync: {start: releaseWatch.syncStart, status: releaseWatch.syncStatus, refresh: () => releaseWatch.refresh(true)},
    bindPress: bindPressGesture,
    add: source => openSecondary('add', null, source),
    cover: catalogueCover, makeTile: catalogueBookTile, sortEntries: sortedCatalogueEntries, makeSaga: catalogueSaga,
  });

  function updateScrollTop() {
    const focused = document.activeElement === scrollTopButton;
    scrollTopButton.hidden = !other.hidden || root.dataset.sidebarOpen === 'true' ||
      (scope !== 'home' && scope !== 'decouverte' && !catalogues.has(scope)) || window.scrollY < window.innerHeight;
    if (focused && scrollTopButton.hidden && other.hidden && root.dataset.sidebarOpen !== 'true') {
      (catalogueView.hidden ? sidebarToggle : inCoverGallery() ? galleryBack : inLibraryCatalogue() ? search : catalogueBack).focus({preventScroll: true});
    }
  }

  function syncCatalogueView() {
    if (other.hidden && disposeBook) dismissBook();
    const catalogue = catalogues.get(scope);
    const visible = Boolean(catalogue) && other.hidden;
    catalogueView.hidden = !visible;
    const coverGallery = visible && inCoverGallery();
    renderLibraryHeader(visible && (inLibraryCatalogue() || coverGallery));
    galleryBack.hidden = !coverGallery;
    const discovering = scope === 'decouverte' && other.hidden;
    discoveryPage.page.hidden = !discovering;
    discoveryPage.setVisible(discovering);
    root.toggleAttribute('data-decouverte-page', discovering);
    if (discovering) {
      const title = find('.library-toolbar-title');
      title.textContent = 'Découverte';
      title.hidden = false;
    }
    root.toggleAttribute('data-settings-page', !other.hidden && other.dataset.view === 'settings');
    // Bilans : page principale de la barre du bas, avec son titre dans la barre du haut comme Ma bibliothèque.
    const balances = !other.hidden && other.dataset.view === 'balances';
    root.toggleAttribute('data-bilans-page', balances);
    // « Tout voir » de Mes succès : la barre du haut dit « Mes succès » et la flèche y ramène.
    const succesFamily = balances && Boolean(balancesApi?.inSuccesFamily);
    if (balances) {
      const title = find('.library-toolbar-title');
      title.textContent = succesFamily ? 'Mes succès' : 'Bilans de lecture';
      title.hidden = false;
    }
    libraryContent.hidden = discovering || Boolean(catalogue) || !other.hidden;
    // Bilans : la flèche n'apparaît que dans « Le fil de mes lectures », au style du bouton de la barre latérale.
    const balancesList = balances && (balancesApi?.view === 'books' || succesFamily);
    catalogueBack.hidden = balances ? !balancesList : (other.hidden && (scope === 'home' || discovering));
    catalogueBack.classList.toggle('toolbar-action', !balancesList);
    const parentTitle = folderTrail.at(-1)?.title;
    const backTo = !other.hidden && catalogues.has(scope) ? catalogueTitleText() : parentTitle;
    catalogueBack.setAttribute('aria-label', succesFamily ? 'Revenir à Mes succès' : balancesList ? 'Revenir au bilan de l’année' : backTo ? `Revenir à « ${backTo} »` : 'Revenir à la bibliothèque');
    destinations.hidden = visible && !inLibraryCatalogue() && !inCoverGallery();
    favoriteCategory.trigger.hidden = !visible || scope === 'favorites';
    root.toggleAttribute('data-catalogue-open', visible);
    const active = countFilters(activeFilters()) + Number(visible && heartsOnly());
    organiseButton.classList.toggle('filter-active', Boolean(active));
    organiseButton.setAttribute('aria-label', active ? `Menu, ${active} ${active === 1 ? 'critère actif' : 'critères actifs'}` : 'Menu');
    requestAnimationFrame(updateScrollTop);
    globalThis.ElpEcouter?.refresh();
  }
  let gesture = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, style, onClick) {
    const node = el('button', `${style} cursor-interaction`, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  const drawnIcons = new Map();
  function icon(name) {
    const node = el('i');
    node.setAttribute('data-lucide', name);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  // Seulement là où une icône attend d'être dessinée (la bibliothèque d'icônes refaisait toutes celles de la page).
  function refreshIcons() {
    // La même icône revient des centaines de fois (couvertures à venir) : dessinée une fois, puis copiée.
    for (const node of [...document.querySelectorAll('[data-lucide]:not(svg)')]) {
      const parent = node.parentElement, wanted = node.outerHTML;
      if (!parent) continue;
      const known = drawnIcons.get(wanted);
      if (known) { node.replaceWith(known.cloneNode(true)); continue; }
      const host = document.createElement('div');
      host.append(node.cloneNode(true));
      window.lucide?.createIcons?.({root: host});
      const drawn = host.firstElementChild;
      if (drawn?.localName !== 'svg') continue;
      drawnIcons.set(wanted, drawn);
      node.replaceWith(drawn.cloneNode(true));
    }
  }
  function announce(text) { find('[data-feedback]').textContent = text; }
  // Côté Mangas de Ma bibliothèque, un dossier compte des tomes et un onglet des séries (choix de la lectrice, 28 déc.).
  function countLabel(count) { return `${count} ${libraryKindApplies() && libraryKind === 'mangas' ? 'tome' : 'livre'}${count === 1 ? '' : 's'}`; }
  const seriesLabel = list => { const count = new Set(list.map(book => sagaGroup(book) ? sagaKey(book) : `book:${book.id}`)).size; return `${count} ${count > 1 ? 'séries' : 'série'}`; };

  let sidebarHideTimer;

  let sidebarOpener = sidebarToggle;

  function setSidebarOpen(open, opener = sidebarToggle) {
    if (open === (root.dataset.sidebarOpen === 'true')) return;
    clearTimeout(sidebarHideTimer);
    const animate = window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches;

    sidebarToggle.setAttribute('aria-expanded', String(open));
    sidebarToggle.setAttribute('aria-label', open ? 'Fermer la barre latérale' : 'Ouvrir la barre latérale');

    if (open) {
      sidebarOpener = opener;
      sidebarOpener.setAttribute('aria-expanded', 'true');
      renderProfileYear();
      renderSidebarTabs();
      closeFolderForm();
      showWindow();
      sidebarLayer.hidden = false;
      sidebarLayer.inert = false;
      sidebarLayer.removeAttribute('aria-hidden');
      libraryMain.inert = true;
      addBookPage.inert = true;
      if (animate) sidebarLayer.getBoundingClientRect();
      root.dataset.sidebarOpen = 'true';
      updateScrollTop();
      (find('.sb-tab[data-open] [data-sb-tab-head]', sidebar) ?? libraryTitle).focus({preventScroll: true});
      return;
    }

    libraryMain.inert = false;
    addBookPage.inert = false;
    const syncBubble = find('[data-sync-text]', sidebar);
    if (syncBubble) syncBubble.hidden = true;
    sidebarOpener.setAttribute('aria-expanded', 'false');
    const target = sidebarOpener.isConnected ? sidebarOpener : sidebarToggle;
    target.focus({preventScroll: true});
    sidebarLayer.inert = true;
    sidebarLayer.setAttribute('aria-hidden', 'true');
    root.dataset.sidebarOpen = 'false';
    updateScrollTop();
    if (animate) {
      sidebarHideTimer = setTimeout(() => { sidebarLayer.hidden = true; }, 230);
    } else {
      sidebarLayer.hidden = true;
    }
  }

  // Barre latérale : la page ouverte s'allume, et seul son onglet est déplié.
  function sidebarKey() {
    if (!other.hidden) return other.dataset.view === 'balances' ? `balances:${balancesState.view || 'year'}` : other.dataset.view;
    if (scope === 'decouverte') return `decouverte:${discoveryPage.tab}`;
    return scope;
  }
  // Sur tablette, il y a la place : les trois onglets restent dépliés.
  const sidebarAllOpen = () => root.dataset.format === 'tablet';
  function openSidebarTab(tab) {
    for (const section of all('.sb-tab', sidebar)) {
      const open = sidebarAllOpen() || section === tab;
      section.toggleAttribute('data-open', open);
      find('[data-sb-tab-head]', section).setAttribute('aria-expanded', String(open));
      find('.sb-pages', section).hidden = !open;
    }
  }
  function refreshSidebarPage() {
    const key = sidebarKey();
    let currentTab = null;
    for (const item of all('[data-sb-key]', sidebar)) {
      const current = item.dataset.sbKey === key;
      if (current) {
        item.setAttribute('aria-current', 'page');
        currentTab = item.closest('.sb-tab');
      } else item.removeAttribute('aria-current');
    }
    for (const item of all('[data-menu-page]', sidebar)) {
      if (item.dataset.menuPage === key) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    return currentTab;
  }
  function renderSidebarTabs() {
    // Depuis une page qui n'est pas dans la barre (l'accueil…), Bibliothèque est dépliée.
    openSidebarTab(refreshSidebarPage() ?? find('[data-sb-tab="library"]', sidebar));
    renderSidebarCounts();
  }
  // Les nombres suivent les changements de la bibliothèque, même barre ouverte.
  function renderSidebarCounts() {
    const counted = withoutChapters(books);
    const counts = {
      all: counted.length,
      pile: counted.filter(libraryLists.pile.includes).length,
      priority: counted.filter(isPriorityBook).length,
      finished: counted.filter(libraryLists.finished.includes).length,
      favorites: counted.filter(libraryLists.favorites.includes).length,
      sagas: new Set(counted.map(book => key(sagaGroup(book))).filter(Boolean)).size,
    };
    // Découverte : seulement le nombre de nouveautés, dans une pastille.
    let fresh = {};
    try { fresh = discoveryPage.newCounts?.() ?? {}; } catch {}
    for (const count of all('[data-sb-count]', sidebar)) {
      const key = count.dataset.sbCount;
      const isNew = key.startsWith('decouverte:');
      const value = isNew ? fresh[key.slice(11)] : counts[key];
      count.classList.toggle('sb-new', isNew);
      count.textContent = Number.isFinite(value) && value > 0 ? String(value) : '';
      if (isNew && value > 0) count.setAttribute('aria-label', `${value} nouveauté${value > 1 ? 's' : ''}`);
      else count.removeAttribute('aria-label');
    }
  }
  for (const head of all('[data-sb-tab-head]', sidebar)) {
    head.addEventListener('click', () => {
      const tab = head.closest('.sb-tab');
      // Tablette : les trois rubriques restent ouvertes, le titre ne replie rien.
      if (sidebarAllOpen()) return;
      openSidebarTab(tab.hasAttribute('data-open') ? null : tab);
    });
  }

  function showWindow(name = '', focusBack = false) {
    if (removing && name !== 'remove') return;
    const previous = openWindow;
    openWindow = name;
    organisePopover.hidden = !name;
    if (name) organisePopover.scrollTop = 0;
    const activePanel = all('[data-window]').find(panel => panel.dataset.window === name);
    all('[data-window]').forEach(panel => { panel.hidden = panel !== activePanel; });
    if (activePanel) organisePopover.setAttribute('aria-labelledby', find('h2', activePanel).id);
    if (name && folderDialog.open) closeFolderForm();
    organiseButton.setAttribute('aria-expanded', String(Boolean(name)));
    if (previous === 'remove' && name !== 'remove') {
      removalSelection.clear();
      removalItems.hidden = true;
      root.removeAttribute('data-removing');
    }
    if (name === 'organiser') {
      (find(`[data-organise-choice="${previous}"]`) ?? find('[data-organise-choice]')).focus({preventScroll: true});
    }
    if (name === 'filter') {
      draft = copy(applied);
      catalogueFavorite.checked = !catalogueView.hidden && favoritesOnly;
      resetFilterPanel();
      filterPicker.focus({preventScroll: true});
    }
    if (name === 'sort') {
      for (const choice of all('[data-sort-choice]')) choice.setAttribute('aria-pressed', String(choice.dataset.sortChoice === sort));
      for (const choice of bookSortChoices) choice.setAttribute('aria-pressed', String(choice.dataset.bookSort === bookSort));
      find('[data-sort-choice][aria-pressed="true"]').focus({preventScroll: true});
    }
    if (name === 'remove') {
      if (previous !== 'remove') {
        removalError.hidden = true;
        removalRequest = undefined;
      }
      root.setAttribute('data-removing', '');
      removalItems.hidden = false;
      renderRemovalItems();
      find('[data-menu-back]', activePanel).focus({preventScroll: true});
    }
    if (focusBack && previous) organiseButton.focus({preventScroll: true});
  }

  function renderRemovalItems() {
    const shared = sameTitles(books);
    const entries = [
      ...folders.map(folder => ({kind: 'folder', id: folder.id, name: folderPath(folder), label: folder.name})),
      ...books.map(book => {
        const label = [book.title, shared(book) && sagaPlaceLabel(book).replace(' ', '\u00a0')].filter(Boolean).join(' · ');
        return {kind: 'book', id: book.id, name: label, label, book};
      }),
    ];
    const keyFor = entry => `${entry.kind}:${entry.id}`;
    const available = new Map(entries.map(entry => [keyFor(entry), entry]));
    for (const id of removalSelection.keys()) {
      if (available.has(id)) removalSelection.set(id, available.get(id));
      else removalSelection.delete(id);
    }
    removalGrid.replaceChildren(...entries.map(entry => {
      const tile = el('label', 'library-removal-tile cursor-interaction');
      const checkbox = el('input');
      const id = keyFor(entry);
      checkbox.type = 'checkbox';
      checkbox.disabled = removing;
      checkbox.checked = removalSelection.has(id);
      checkbox.setAttribute('aria-label', `Sélectionner ${entry.kind === 'folder' ? 'le dossier' : 'le livre'} ${entry.name}`);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) removalSelection.set(id, entry);
        else removalSelection.delete(id);
        removalError.hidden = true;
        removalRequest = undefined;
        updateRemovalSummary();
      });
      const art = el('span', 'library-removal-art');
      art.setAttribute('aria-hidden', 'true');
      art.append(entry.kind === 'folder' ? icon('folder') : catalogueCover(entry.book));
      tile.append(checkbox, art, el('span', '', entry.label));
      return tile;
    }));
    if (!entries.length) removalGrid.append(el('p', 'empty', 'Aucun livre ni dossier à supprimer.'));
    updateRemovalSummary();
    refreshIcons();
  }

  function updateRemovalSummary() {
    const selected = [...removalSelection.values()];
    const count = selected.length;
    removeCount.textContent = count
      ? `${count} ${count === 1 ? 'élément sélectionné' : 'éléments sélectionnés'}`
      : 'Coche les éléments à supprimer.';
    removalSummary.hidden = !count;
    removalSummary.replaceChildren(...selected.map(entry => {
      const card = el('li');
      card.append(icon(entry.kind === 'folder' ? 'folder' : 'book'), el('span', '', entry.name));
      return card;
    }));
    removalNote.hidden = !selected.some(entry => entry.kind === 'folder');
    removalThumb.disabled = !count || removing;
    refreshIcons();
  }

  async function confirmRemoval() {
    if (removing || !removalSelection.size) return;
    const selected = [...removalSelection.values()];
    const booksToRemove = selected.filter(entry => entry.kind === 'book').map(entry => entry.id);
    const foldersToRemove = selected.filter(entry => entry.kind === 'folder').map(entry => entry.id);
    removing = true;
    removalError.hidden = true;
    removalItems.inert = true;
    updateRemovalSummary();
    try {
      removalRequest ??= crypto.randomUUID();
      const library = await storage.removeSelection({books: booksToRemove, folders: foldersToRemove}, removalRequest);
      updateStoredLibrary(library);
      removing = false;
      showWindow('', true);
      if (currentFolder() && !folders.some(folder => folder.id === currentFolder().id)) {
        setScope(scope, selectedGenre);
      } else renderContent();
      announce(selected.length === 1 ? 'Élément supprimé.' : `${selected.length} éléments supprimés.`);
    } catch {
      removalError.textContent = 'La suppression n’a pas pu être confirmée. Réessaie.';
      removalError.hidden = false;
    } finally {
      removing = false;
      removalItems.inert = false;
      updateRemovalSummary();
    }
  }

  removalThumb.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || removalThumb.disabled) return;
    removalDrag = {id: event.pointerId, start: event.clientX, distance: 0};
    removalThumb.setPointerCapture(event.pointerId);
  });
  removalThumb.addEventListener('pointermove', event => {
    if (event.pointerId !== removalDrag?.id) return;
    const limit = Math.max(1, removalTrack.clientWidth - removalThumb.offsetWidth - 2);
    removalDrag.distance = Math.min(limit, Math.max(0, event.clientX - removalDrag.start));
    removalTrack.style.setProperty('--removal-offset', `${removalDrag.distance}px`);
  });
  function endRemovalDrag(event) {
    if (event.pointerId !== removalDrag?.id) return;
    const limit = removalTrack.clientWidth - removalThumb.offsetWidth - 2;
    const complete = event.type === 'pointerup' && removalDrag.distance >= limit - 10;
    removalDrag = undefined;
    removalTrack.style.removeProperty('--removal-offset');
    if (complete) void confirmRemoval();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) removalThumb.addEventListener(event, endRemovalDrag);
  removalThumb.addEventListener('click', event => { if (event.detail === 0) void confirmRemoval(); });

  const filterPicker = find('[data-filter-picker]');
  const categoryMenu = find('[data-filter-categories]');
  const filterRows = find('[data-filter-rows]');
  const filterFields = new Map();
  const selectedCategories = new Set();
  let pickerOpen = false;

  function categoryValues(category) {
    if (category === favoriteCategory) return catalogueFavorite.checked ? ['Activé'] : [];
    return category.kinds.flatMap(kind => draft[kind]);
  }

  function selectedDraft() {
    const selection = emptyFilters();
    for (const category of selectedCategories) {
      for (const kind of category.kinds) selection[kind] = draft[kind];
    }
    return selection;
  }

  function showDraft() {
    const active = [...selectedCategories];
    const pickerLabel = active.length > 1 ? `${active.length} catégories choisies` : active[0]?.label ?? 'Choisir les filtres';
    find('[data-filter-picker-label]').textContent = pickerLabel;
    filterPicker.setAttribute('aria-expanded', String(pickerOpen));
    categoryMenu.hidden = !pickerOpen;
    filterRows.hidden = pickerOpen;
    for (const category of filterCategories) {
      const enabled = selectedCategories.has(category);
      const values = categoryValues(category);
      const summary = values.length > 1 ? `${values.length} choix` : values[0];
      category.trigger.setAttribute('aria-pressed', String(enabled));
      category.caption.textContent = enabled && summary ? `${category.label} · ${summary}` : category.label;
      category.section.hidden = !enabled || (category === favoriteCategory && catalogueView.hidden);
      category.heading.hidden = category !== favoriteCategory && active.length <= 1;
    }
    find('[data-clear-filters]').disabled = !countFilters(selectedDraft()) && !catalogueFavorite.checked;
  }

  function setPicker(open) {
    pickerOpen = open;
    if (!open) renderFilterFields();
    showDraft();
  }

  function optionKeyMatches(label, query) {
    const normalized = key(label);
    return key(query).split(/\s+/).every(part => normalized.includes(part));
  }

  function filterSearch(title, placeholder, kinds, parent) {
    const line = el('label', 'read-filter-search');
    const searchField = el('input');
    searchField.type = 'search';
    searchField.placeholder = placeholder;
    searchField.setAttribute('aria-label', title);
    const refresh = () => {
      for (const kind of kinds) {
        const field = filterFields.get(kind);
        field.expanded = false;
        renderFilterField(kind);
      }
    };
    searchField.addEventListener('input', refresh);
    searchField.addEventListener('keydown', event => {
      if (event.key === 'Escape' && searchField.value) {
        event.stopPropagation();
        searchField.value = '';
        refresh();
      }
    });
    line.append(icon('search'), searchField);
    parent.append(line);
    return searchField;
  }

  function valuesForFacet(kind, book) {
    if (kind === 'genre') return book.genres;
    if (kind === 'subgenre') return book.subgenres;
    return book.tropes;
  }

  function facetCounts(kind) {
    const context = selectedDraft();
    if (kind === 'trope') context.trope = [];
    else context.genre = context.subgenre = [];
    const counts = new Map();
    for (const book of filterBooks(true, context)) {
      if (!catalogueView.hidden && (!catalogueIncludes(book) || (catalogueFavorite.checked && !book.coupDeCoeur))) continue;
      if (kind === 'subgenre' && selectedCategories.has(criteria[0]) && draft.genre.length && !book.genres.some(name => draft.genre.includes(name))) continue;
      for (const name of new Set(valuesForFacet(kind, book).map(key))) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  }

  function toggleValue(kind, label, enabled) {
    draft[kind] = enabled ? [...draft[kind], label] : draft[kind].filter(value => value !== label);
    renderFilterFields();
    showDraft();
    const field = filterFields.get(kind);
    const next = all('[data-filter-option]', field.list).find(option => option.dataset.filterOption === label);
    (next ?? field.search)?.focus({preventScroll: true});
  }

  function renderChoiceLines(kind, field, choices) {
    for (const label of choices) {
      const author = kind === 'author';
      const row = el('label', author ? 'cursor-interaction' : 'read-filter-line cursor-interaction');
      const input = el('input');
      const text = el('span', '', label);
      const mark = el('span', author ? 'read-author-mark' : 'read-filter-dot');
      mark.setAttribute('aria-hidden', 'true');
      input.type = 'checkbox';
      input.checked = draft[kind].includes(label);
      input.setAttribute('data-filter-option', label);
      input.addEventListener('change', () => toggleValue(kind, label, input.checked));
      row.append(input, ...(author ? [text, mark] : [mark, text]));
      field.list.append(row);
    }
    if (!choices.length) field.list.append(el('p', 'read-filter-empty', 'Aucun nom trouvé.'));
  }

  function renderFacetTrack(kind, field, choices, query) {
    const counts = facetCounts(kind);
    const selected = draft[kind];
    const remaining = choices.filter(label => !selected.includes(label));
    const suggestions = query.trim() ? remaining : remaining.filter(label => counts.has(key(label)));
    const visible = [...selected, ...(field.expanded ? remaining : suggestions.slice(0, query.trim() ? 8 : 5))];
    field.more.hidden = !field.expanded && remaining.length === visible.length - selected.length;
    field.more.textContent = field.expanded ? 'Réduire' : 'Voir plus';
    field.more.setAttribute('aria-expanded', String(field.expanded));
    field.list.setAttribute('data-expanded', String(field.expanded));
    for (const label of visible) {
      const picked = selected.includes(label);
      const tally = counts.get(key(label)) ?? 0;
      const choice = button(label, 'read-facet-choice', () => toggleValue(kind, label, !picked));
      choice.setAttribute('aria-pressed', String(picked));
      choice.setAttribute('aria-label', `${label}, ${countLabel(tally)}`);
      choice.setAttribute('data-filter-option', label);
      const count = el('small', '', tally);
      count.setAttribute('aria-hidden', 'true');
      choice.append(count);
      field.list.append(choice);
    }
    if (!visible.length) {
      const notice = el('p', 'read-filter-empty', query.trim() ? 'Aucun résultat pour cette recherche.' : 'Aucun choix avec ces filtres.');
      notice.setAttribute('role', 'status');
      field.list.append(notice);
    }
  }

  function renderFilterField(kind) {
    const field = filterFields.get(kind);
    const query = field.search?.value ?? '';
    const choices = kind === 'subgenre' && draft.genre.length
      ? sorted(unique([...draft.genre.flatMap(name => subgenresOf(genreByName.get(name))), ...draft.subgenre]))
      : options[kind];
    const matching = choices.filter(label => draft[kind].includes(label) || optionKeyMatches(label, query));
    field.list.replaceChildren();
    if (field.more) renderFacetTrack(kind, field, matching, query);
    else renderChoiceLines(kind, field, matching);
  }

  function renderFilterFields() {
    for (const category of selectedCategories) {
      for (const kind of category.kinds) renderFilterField(kind);
    }
  }

  function resetFilterPanel() {
    selectedCategories.clear();
    for (const category of filterCategories) {
      if (categoryValues(category).length) selectedCategories.add(category);
    }
    for (const field of filterFields.values()) {
      if (field.search) field.search.value = '';
      field.expanded = false;
    }
    setPicker(false);
  }

  function addFacetField(kind, label, searchField, parent) {
    const group = el('div', 'read-facet-group');
    const heading = el('div', 'read-facet-heading');
    const list = el('div', 'read-facet-track');
    list.id = `${root.id}-facet-${kind}`;
    list.setAttribute('aria-label', label);
    list.setAttribute('role', 'group');
    const more = button('Voir plus', '', () => {
      const field = filterFields.get(kind);
      field.expanded = !field.expanded;
      renderFilterField(kind);
    });
    more.setAttribute('aria-controls', list.id);
    heading.append(el('span', '', label), more);
    group.append(heading, list);
    parent.append(group);
    filterFields.set(kind, {list, search: searchField, more, expanded: false});
  }

  filterPicker.addEventListener('click', () => setPicker(!pickerOpen));
  for (const category of filterCategories) {
    const isFavorite = category === favoriteCategory;
    const trigger = button('', '', () => {
      if (isFavorite) {
        selectedCategories.add(category);
        setPicker(false);
        catalogueFavorite.focus({preventScroll: true});
        return;
      }
      if (selectedCategories.has(category)) selectedCategories.delete(category);
      else selectedCategories.add(category);
      showDraft();
    });
    const caption = el('span', '', category.label);
    const check = icon('check');
    check.className = 'read-category-check';
    trigger.setAttribute('data-filter-category', isFavorite ? 'favorite' : category.kinds[0]);
    trigger.hidden = isFavorite;
    const mark = el('span', 'read-category-mark');
    mark.append(icon(category.icon));
    trigger.append(mark, caption, check);
    categoryMenu.append(trigger);
    const section = el('div', 'read-category');
    const heading = el('h3', '', category.label);
    section.append(heading);
    filterRows.append(section);
    Object.assign(category, {trigger, caption, section, heading});
    if (isFavorite) {
      section.append(favoriteControl);
      continue;
    }

    const first = category.kinds[0];
    if (first === 'genre') {
      const input = filterSearch('Rechercher un genre ou un sous-genre', 'Genre ou sous-genre…', category.kinds, section);
      addFacetField('genre', 'Genre', input, section);
      addFacetField('subgenre', 'Sous-genre', input, section);
    } else if (first === 'trope') {
      const input = filterSearch('Rechercher un trope', 'Rechercher un trope…', category.kinds, section);
      addFacetField('trope', 'Tropes', input, section);
    } else {
      const author = first === 'author';
      const input = author ? filterSearch('Rechercher un auteur ou une autrice', 'Rechercher un nom…', category.kinds, section) : null;
      const list = el(author ? 'div' : 'fieldset', author ? 'read-author-choices' : 'read-filter-lines');
      if (author) list.setAttribute('role', 'group');
      list.setAttribute('aria-label', author ? 'Noms disponibles' : 'Statuts de lecture');
      section.append(list);
      filterFields.set(first, {search: input, list});
    }
  }
  showDraft();

  function saveAppliedFilters() {
    if (!countFilters(activeFilters())) return;
    const signature = filters => JSON.stringify([...[...filterLabelOrder, 'priority'].map(kind => sorted(filters[kind] ?? [])), ...extraSignature(filters)]);
    const duplicate = savedFilters.some(filters => signature(filters) === signature(activeFilters()));
    if (!duplicate) {
      savedFilters.push(copy(activeFilters()));
      savePreferences().catch(showStorageError);
    }
    const notice = catalogueView.hidden ? filterNotice : catalogueFilterNotice;
    notice.hidden = false;
    notice.textContent = duplicate ? 'Ce filtre est déjà enregistré.' : 'Filtre enregistré.';
  }

  function applyFilters(filters) {
    dismissImport();
    applied = copy(filters);
    other.hidden = true;
    showWindow('', true);
    renderContent();
  }

  function inLibraryCatalogue() {
    return scope === 'all' || scope === 'pile' || scope === 'finished';
  }

  function inLibraryRoot() {
    return inLibraryCatalogue() && !currentFolder();
  }

  // Les fenêtres « Filtres » et « Trier par » de Ma bibliothèque, adaptées à l'onglet ouvert.
  const libraryPanels = globalThis.ElpLibraryPanels?.createLibraryPanels({
    key, person, sagaGroup, sagaKey, statuses, books: () => books, isManga: isMangaBook, finishedAt: accFinishedAt,
    total: (saga, volumes) => { try { return accTotal(saga, volumes); } catch { return 0; } },
    host: find('[data-library-dialog="filters"]').parentNode, closed: () => libraryInvoker?.focus({preventScroll: true}),
  });
  // Un critère absent de l'onglet ouvert (la note dans la pile…) ne le filtre pas : il attend le retour dans son onglet.
  function activeFilters(tab = scope, kind = libraryKind) {
    if (!libraryPanels || !inLibraryCatalogue()) return applied;
    const offered = libraryPanels.filters(tab, kind);
    return Object.fromEntries(Object.entries(applied).filter(([name]) => offered.includes(name)));
  }
  const heartsOnly = (tab = scope, kind = libraryKind) => favoritesOnly &&
    (!libraryPanels || !inLibraryCatalogue() || libraryPanels.filters(tab, kind).includes('heart'));
  const hasHeart = book => libraryPanels ? libraryPanels.matches(book, {heart: ['oui']}) : Boolean(book.coupDeCoeur);
  function librarySort(tab = scope) {
    if (!libraryPanels) return bookSort;
    const offered = libraryPanels.sorts(tab, libraryKind);
    return [librarySorts[libraryKind]?.[tab], bookSort].find(order => offered.includes(order)) ?? 'author';
  }

  function filterBooks(includeQuery, filters = activeFilters(), byKind = true) {
    const field = catalogues.has(scope) && !inLibraryCatalogue() ? catalogueSearch : search;
    // Les initiales se cherchent avec ou sans points et espaces : « a.j. », « A. J. » ou « aj ».
    const plain = text => key(text).replace(/(?<!\p{L})(\p{L})\.\s*/gu, '$1');
    const words = includeQuery ? plain(field.value).split(/\s+/).filter(Boolean) : [];
    // Écrites avec leurs points, elles commencent un nom : « a.j. » ne trouve pas « Majesty ».
    const starts = new Set([...(includeQuery ? key(field.value) : '').matchAll(/(?<!\p{L})(?:\p{L}\.\s*){2,}/gu)].map(match => match[0].replace(/[.\s]/g, '')));
    const sagas = tomeSagas();
    return books.filter(book => {
      if (byKind && !inLibraryKind(book)) return false;
      if (hiddenChapter(book, sagas)) return false;
      const match = (kind, values) => !filters[kind]?.length || filters[kind].some(label => values.some(value => key(value) === key(label)));
      const searchable = words.length ? plain([book.title, book.author, book.saga ?? '', sagaGroup(book)].join(' ')) : '';
      return words.every(word => (starts.has(word) ? ' ' + searchable : searchable).includes(starts.has(word) ? ' ' + word : word)) &&
        match('genre', book.genres) && match('subgenre', book.subgenres) && match('trope', book.tropes) &&
        match('status', [book.status]) && (libraryPanels || match('author', [book.author])) && match('priority', [book.readingPriority ?? '']) && (!libraryPanels || libraryPanels.matches(book, filters));
    });
  }

  function createArt(genre) {
    const cropSize = 230;
    const n = genre.supplementaryArt;
    const art = el('span', genre.crop ? 'art' : 'art supplementary');
    const [x,y,side] = genre.crop ?? [[143,378,622,873,1120][n % 5] - cropSize / 2, [163,401,632,863,1099][Math.floor(n / 5)] - cropSize / 2, cropSize];
    art.setAttribute('aria-hidden', 'true');
    art.style.setProperty('--atlas-scale', `${100 * 1254 / side}%`);
    art.style.setProperty('--atlas-x', `${100 * x / (1254 - side)}%`);
    art.style.setProperty('--atlas-y', `${100 * y / (1254 - side)}%`);
    return art;
  }

  function currentFolder() { return folderTrail.at(-1)?.folder; }

  const libraryFolderRoot = 'list:all';
  const libraryFolderRoots = new Set([libraryFolderRoot, 'list:pile', 'list:finished', 'list:priority', 'list:read-favorites']);

  function folderParent() {
    const folder = currentFolder();
    if (folder) return folder.id;
    if (scope === 'genre') return `genre:${selectedGenre.name}`;
    const parent = `list:${scope === 'home' ? activeLibraryTab : scope}`;
    return libraryFolderRoots.has(parent) ? libraryFolderRoot : parent;
  }

  function childFolders(parent) {
    return folders.filter(folder => parent === libraryFolderRoot
      ? libraryFolderRoots.has(folder.parent) : folder.parent === parent);
  }

  function inCoverGallery() {
    return scope === 'priority' || scope === 'read-favorites';
  }

  function libraryFolderIds() {
    const childrenByParent = new Map();
    for (const folder of folders) {
      if (!childrenByParent.has(folder.parent)) childrenByParent.set(folder.parent, []);
      childrenByParent.get(folder.parent).push(folder.id);
    }
    const visible = new Set();
    const pending = [...libraryFolderRoots];
    while (pending.length) {
      for (const id of childrenByParent.get(pending.pop()) ?? []) {
        if (visible.has(id)) continue;
        visible.add(id);
        pending.push(id);
      }
    }
    return visible;
  }

  function catalogueTitleText() {
    return currentFolder()?.name ?? (scope === 'genre' ? selectedGenre.name : libraryLists[scope]?.title ?? 'Ma bibliothèque');
  }

  function catalogueIncludes(book) {
    const folder = currentFolder();
    if (folder) {
      return Boolean(book.folderIds?.includes(folder.id)) &&
        (!inLibraryCatalogue() || libraryLists[scope].includes(book));
    }
    if (scope === 'genre') {
      return libraryLists[activeLibraryTab].includes(book) && book.genres.includes(selectedGenre.name);
    }
    return libraryLists[scope]?.includes(book) ?? true;
  }

  const folderDialog = find('[data-folder-dialog]');
  const folderForm = find('[data-folder-form]');
  const folderFormTitle = find('#elp-folder-form-title');
  const folderParentMenu = find('[data-folder-parent-menu]');
  const folderParentTrigger = find('[data-folder-parent-trigger]');
  const folderIndexResults = find('[data-folder-index-results]');
  const folderIndexSearch = find('[data-folder-index-search]');
  const folderIndexQueries = {genre: '', subgenre: ''};
  let folderIndexMode = 'genre';
  let folderIndexParent = '';
  let folderDestination;
  let folderBrowsing;
  let folderFormTrigger = folderButton;
  let bookFolderForm;
  const folderName = find('[data-folder-input]');
  const folderFeedback = find('[data-folder-feedback]');
  const folderFeedbackText = find('[data-folder-feedback-text]');
  const folderCreated = find('[data-folder-created]');
  const folderCreatedPath = find('[data-folder-created-path]');
  const folderSubmit = find('[data-folder-submit]');
  const folderGrid = find('[data-collection-grid]');
  const viewSwitch = find('[data-catalogue-view-switch]');
  const nextCatalogueMode = {overview: 'collections', collections: 'books', books: 'overview'};
  const catalogueModeLabels = {
    overview: 'Vue générale',
    collections: 'Mes collections',
    books: 'Mes livres',
  };
  let catalogueMode = 'overview';
  const folderEmpty = find('[data-collection-empty]');
  const collectionsPanel = folderGrid.closest('[data-catalogue-panel]');
  const booksPanel = catalogueOutput.closest('[data-catalogue-panel]');
  const booksHeading = find('[data-catalogue-book-heading]');
  let folderRequest = 0;
  const folderArtwork = ['sagas', 'reread', 'favorites', 'short', 'new'];
  const sectionMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const catalogueSections = all('[data-catalogue-section-toggle]', catalogueView).map(control => ({
    control,
    heading: control.closest('h2'),
    section: control.closest('[data-catalogue-panel]'),
    panel: document.getElementById(control.getAttribute('aria-controls')),
    timer: 0,
  }));

  function setSectionExpanded(section, expanded, animateFilets = true) {
    section.control.setAttribute('aria-expanded', String(expanded));
    section.panel.toggleAttribute('data-collapsed', !expanded);
    section.panel.inert = !expanded;
    for (const animation of section.filets ?? []) animation.cancel();
    section.filets = [];
    if (animateFilets && !sectionMotion.matches) {
      for (const filet of all('.catalogue-filet', section.control)) {
        section.filets.push(filet.animate([
          {transform: 'scaleX(1)', opacity: 1},
          {transform: 'scaleX(.58)', opacity: .58, offset: .32},
          {transform: 'scaleX(1)', opacity: 1},
        ], {duration: 480, easing: 'ease-out'}));
      }
    }
  }

  function resetCatalogueSections() {
    catalogueView.setAttribute('data-prepare-entrance', '');
    for (const section of catalogueSections) {
      clearTimeout(section.timer);
      setSectionExpanded(section, sectionMotion.matches, false);
    }
  }

  function animateCatalogueSections() {
    catalogueView.getBoundingClientRect();
    catalogueView.removeAttribute('data-prepare-entrance');
    if (sectionMotion.matches) return;
    catalogueSections.forEach((section, index) => {
      if (!section.section.hidden && !section.heading.hidden) {
        section.timer = setTimeout(() => setSectionExpanded(section, true), 90 + index * 190);
      }
    });
  }

  for (const section of catalogueSections) {
    section.control.addEventListener('click', () => {
      clearTimeout(section.timer);
      setSectionExpanded(section, section.control.getAttribute('aria-expanded') === 'false');
    });
  }

  function showingCatalogueList() {
    return (scope === 'all' || scope === 'pile' || scope === 'finished' || scope === 'favorites') && !currentFolder();
  }

  function catalogueListIsEmpty() {
    return !books.some(book => inLibraryKind(book) && libraryLists[scope].includes(book));
  }

  function updateCatalogueMode() {
    const redesigned = showingCatalogueList();
    const favorites = scope === 'favorites' && redesigned;
    const searching = Boolean(catalogueSearch.value.trim());
    const empty = redesigned && catalogueListIsEmpty();
    const hasCollections = empty && folders.some(folder => folder.parent === folderParent());
    const effectiveMode = inCoverGallery() ? 'books' : inLibraryCatalogue() ? libraryDisplayMode() : empty && catalogueMode !== 'collections' ? 'books' : catalogueMode;
    const overview = effectiveMode === 'overview' && !searching;
    const foldersWithBooks = inLibraryCatalogue() && effectiveMode === 'collections';
    if (inLibraryCatalogue()) updateLibrarySwitcher(effectiveMode);
    catalogueView.toggleAttribute('data-catalogue-list', redesigned);
    catalogueView.toggleAttribute('data-favorites-catalogue', favorites);
    catalogueSearchForm.hidden = inCoverGallery() || inLibraryCatalogue() || (favorites && empty);
    viewSwitch.hidden = inCoverGallery() || scope === 'sagas' || favorites || searching || (empty && !hasCollections);
    find('[data-catalogue-search-form] [data-clear-catalogue-search]').hidden = !searching;
    const destination = nextCatalogueMode[catalogueMode];
    viewSwitch.setAttribute('aria-label', destination === 'overview'
      ? 'Afficher la vue générale'
      : `Afficher ${catalogueModeLabels[destination]}`);
    for (const symbol of all('[data-view-destination]', viewSwitch)) {
      symbol.hidden = symbol.dataset.viewDestination !== destination;
    }
    for (const entry of catalogueSections) {
      const isBooks = entry.section.dataset.cataloguePanel === 'books';
      entry.section.hidden = scope === 'sagas' || favorites || searching ? !isBooks : !overview && !foldersWithBooks && entry.section.dataset.cataloguePanel !== effectiveMode;
      entry.heading.hidden = foldersWithBooks ? !isBooks && !currentFolder()
        : scope === 'sagas' || favorites ? empty || !isBooks : !(overview || (searching && isBooks && !empty));
      entry.control.disabled = searching;
      if (!overview && !entry.section.hidden && entry.panel.inert) {
        setSectionExpanded(entry, true, false);
      }
    }
  }

  function expandVisibleCatalogueSections() {
    for (const entry of catalogueSections) {
      clearTimeout(entry.timer);
      if (!entry.section.hidden) setSectionExpanded(entry, true, false);
    }
  }

  function selectCatalogueMode(mode) {
    catalogueMode = mode;
    if (inLibraryCatalogue()) renderContent();
    else updateCatalogueMode();
    expandVisibleCatalogueSections();
  }

  const libraryTabs = all('[data-library-scope]');
  const libraryKindButtons = all('[data-library-kind]');
  const libraryToggle = find('[data-library-toggle]');
  const libraryDialogs = new Map(all('[data-library-dialog]').map(dialog => [dialog.dataset.libraryDialog, dialog]));
  const librarySheet = libraryDialogs.get('filters');
  const libraryDialogHomes = new Map();
  for (const dialog of libraryDialogs.values()) {
    const home = document.createComment('library-dialog');
    dialog.before(home);
    libraryDialogHomes.set(dialog, home);
  }
  const libraryHeart = find('[data-library-heart]');
  const libraryReset = find('[data-library-reset]');
  const libraryOrders = all('[data-library-order]');
  let libraryInvoker;
  let libraryDraft;

  function libraryDisplayMode() {
    return catalogueMode === 'overview' ? 'books' : catalogueMode;
  }

  function updateLibrarySwitcher(mode) {
    // La pièce montre la vue ouverte (choix de la lectrice, 27 déc.), plus celle où le bouton mène.
    const view = mode === 'books' ? 'books' : 'collections';
    if (libraryToggle.dataset.view !== view) libraryToggle.dataset.view = view;
    libraryToggle.setAttribute('aria-label', view === 'books' ? 'Livres affichés, passer aux dossiers' : 'Dossiers affichés, passer aux livres');
    libraryToggle.hidden = Boolean(search.value.trim()) || recentOpen();
    libraryTools.hidden = view === 'books' || libraryToggle.hidden || Boolean(libraryOrganising);
  }

  function renderLibraryHeader(visible) {
    const gallery = inCoverGallery();
    root.toggleAttribute('data-library-refitted', visible);
    root.toggleAttribute('data-library-organise-toolbar', visible && !gallery);
    find('[data-library-refit]').hidden = !visible || gallery;
    const title = find('.library-toolbar-title');
    title.hidden = !visible;
    if (!visible || gallery) libraryTools.hidden = true;
    if (!visible) {
      libraryToggle.hidden = true;
      return;
    }
    title.textContent = gallery ? libraryLists[scope].title : arranging() ? 'Ranger mes livres' : renaming() ? 'Renommer un dossier' : libraryLists.all.title;
    if (gallery) return;
    const seen = (tab, kind) => filterBooks(true, activeFilters(tab, kind), false).filter(book =>
      isMangaBook(book) === (kind === 'mangas') && (!heartsOnly(tab, kind) || hasHeart(book)));
    for (const button of libraryKindButtons) {
      const kind = button.dataset.libraryKind;
      button.setAttribute('aria-pressed', String(kind === libraryKind));
      const list = seen(scope, kind);
      const number = kind === 'mangas' ? seriesLabel(list).split(' ')[0] : String(list.length);
      button.setAttribute('aria-label', kind === 'mangas' ? `Mangas, ${seriesLabel(list)}` : `Romans, ${number}`);
      const total = find('[data-library-kind-total]', button);
      if (total.textContent !== number) total.textContent = number;
    }
    const tabLabels = {all: kindText('Tous mes livres', 'Tous mes romans', 'Tous mes mangas'), pile: 'Ma pile à lire', finished: libraryLists.finished.title};
    for (const tab of libraryTabs) {
      const tabScope = tab.dataset.libraryScope;
      tab.setAttribute('aria-pressed', String(tabScope === scope));
      // Sur téléphone, un mot court ; sur tablette, le nom entier (la feuille de style choisit).
      const label = find('.library-tab-long', tab);
      if (label.textContent !== tabLabels[tabScope]) label.textContent = tabLabels[tabScope];
      const list = seen(tabScope, libraryKind).filter(book => !hiddenChapter(book) && libraryLists[tabScope].includes(book));
      const count = libraryKind === 'mangas' ? seriesLabel(list) : list.length;
      tab.setAttribute('aria-label', `${tabLabels[tabScope]}, ${count}`);
      const total = find('[data-library-tab-total]', tab);
      const number = String(count);
      if (total.textContent !== number) total.textContent = number;
    }
    for (const trigger of all('.library-find-tools [data-library-open]')) {
      if (trigger.dataset.libraryOpen === 'sort') continue;
      // Le même nombre que sur « Appliquer » : chaque choix coché compte.
      const count = Object.values(activeFilters()).reduce((sum, chosen) => sum + (chosen?.length || 0), 0) + Number(heartsOnly());
      const badge = find('.library-filter-count', trigger) ?? trigger.appendChild(el('span', 'library-filter-count'));
      badge.setAttribute('aria-hidden', 'true');
      badge.hidden = !count;
      badge.textContent = count || '';
      trigger.setAttribute('aria-label', (trigger.dataset.libraryOpen === 'menu' ? 'Filtres et tri' : 'Filtrer') + (count ? `, ${count} ${count > 1 ? 'filtres posés' : 'filtre posé'}` : ''));
    }
  }

  // Changer d'onglet garde la vue, la recherche et le dossier ouvert.
  function openLibraryTab(next, keepFolder = true) {
    const mode = libraryDisplayMode();
    const query = search.value;
    const favorite = favoritesOnly;
    const trail = keepFolder ? [...folderTrail] : [];
    // Un seul affichage : setScope dessinait déjà la page, avant que le tri et la recherche soient remis.
    renderHeld = true;
    try { setScope(next); } finally { renderHeld = false; }
    if (trail.length) trail[0] = {...trail[0], title: catalogueTitleText()};
    folderTrail.push(...trail.map(entry => ({...entry, top: 0})));
    catalogueMode = mode;
    search.value = query;
    favoritesOnly = favorite;
    activeLibraryTab = next;
    drawFirst = true;
    renderContent();
    savePreferences().catch(showStorageError);
  }
  for (const tab of libraryTabs) tab.addEventListener('click', () => {
    if (tab.dataset.libraryScope !== scope) openLibraryTab(tab.dataset.libraryScope);
  });

  for (const button of libraryKindButtons) button.addEventListener('click', () => {
    const next = button.dataset.libraryKind;
    if (next === libraryKind) return;
    libraryKind = next;
    try { localStorage.setItem(libraryKindStore, next); } catch {}
    drawFirst = true;
    renderContent();
  });

  find('[data-library-new-folder]').addEventListener('click', () => {
    setSidebarOpen(false);
    folderButton.click();
  });
  find('[data-library-remove]').addEventListener('click', () => {
    setSidebarOpen(false);
    showWindow('remove');
  });

  let libraryTurn = 0;
  libraryToggle.addEventListener('click', () => {
    const next = libraryToggle.dataset.view === 'books' ? 'collections' : 'books';
    const turn = ++libraryTurn;
    updateLibrarySwitcher(next);
    // La pièce part tout de suite ; la page, plus longue à dessiner, suit à l'image d'après.
    requestAnimationFrame(() => setTimeout(() => {
      if (turn !== libraryTurn) return;
      libraryOrganising = '';
      selectCatalogueMode(next);
      announce(next === 'books' ? 'Vue Livres' : 'Vue Dossiers');
    }));
  });

  const choiceLabels = {
    status: {'Terminé': 'Lu'},
    priority: {'Plus tard': 'À lire plus tard', 'Bientôt': 'À lire bientôt', 'En premier': 'À lire en priorité'},
  };
  const choiceIcons = {
    status: {'À lire': 'bookmark', 'En cours': 'book-open', 'Terminé': 'book-check', 'En pause': 'pause', 'Abandonné': 'book-x'},
    priority: {'Plus tard': 'clock', 'Bientôt': 'book-open', 'En premier': 'star'},
  };

  function refreshLibraryReset() {
    libraryReset.disabled = !countFilters(libraryDraft) && !libraryHeart.checked;
  }

  function renderLibraryFilterChoices() {
    for (const details of all('[data-library-facet]', librarySheet)) {
      const kind = details.dataset.libraryFacet;
      const values = libraryDraft[kind];
      const choices = find('.library-facet-options', details);
      choices.replaceChildren();
      // Genres et sous-genres : seulement ceux de ses livres, pour qu'aucun choix ne mène à une page vide.
      const field = {genre: 'genres', subgenre: 'subgenres'}[kind];
      const present = field ? books.flatMap(book => book[field] ?? []).filter(Boolean) : null;
      const owned = new Set(present?.map(key));
      const offered = scope === 'decouverte' ? discoveryPage.filterOptions(kind)
        : present ? sorted(unique([...options[kind].filter(value => owned.has(key(value))), ...present]))
        : options[kind];
      for (const value of unique([...offered, ...values])) {
        const row = el('label', 'library-facet-choice');
        const field = el('input');
        field.type = 'checkbox';
        field.checked = values.includes(value);
        const symbol = choiceIcons[kind]?.[value];
        if (symbol) row.append(icon(symbol));
        row.append(el('span', '', choiceLabels[kind]?.[value] ?? value), field, el('span', 'library-choice-check'));
        field.addEventListener('change', () => {
          libraryDraft[kind] = field.checked ? [...libraryDraft[kind], value] : libraryDraft[kind].filter(item => item !== value);
          refreshLibraryReset();
        });
        choices.append(row);
      }
      if (!choices.children.length) choices.append(el('p', '', 'Aucun choix disponible.'));
    }
    refreshLibraryReset();
    refreshIcons();
  }

  function openLibraryDialog(name, control) {
    const parent = control.closest('dialog');
    if (!parent) libraryInvoker = control;
    parent?.close();
    if (libraryPanels && inLibraryCatalogue() && name !== 'menu') {
      if (name === 'sort') {
        libraryPanels.openSort({tab: scope, kind: libraryKind, current: librarySort(), onPick(order) {
          librarySorts = {...librarySorts, [libraryKind]: {...librarySorts[libraryKind], [scope]: order}};
          renderContent();
          savePreferences().catch(showStorageError);
        }});
        return;
      }
      libraryPanels.openFilters({
        tab: scope, kind: libraryKind, filters: {...applied, heart: favoritesOnly ? ['Seulement mes coups de cœur'] : []},
        books: books.filter(book => inLibraryKind(book) && libraryLists[scope].includes(book)),
        onApply({heart = [], ...chosen}) {
          favoritesOnly = heart.length > 0;
          applyFilters({...emptyFilters(), ...chosen});
        },
      });
      return;
    }
    const dialog = libraryDialogs.get(name);
    if (name === 'filters') {
      libraryDraft = {...emptyFilters(), ...copy(scope === 'decouverte' ? discoveryPage.filters : applied)};
      libraryHeart.checked = scope === 'decouverte' ? discoveryPage.favorites : favoritesOnly;
      dialog.toggleAttribute('data-decouverte', scope === 'decouverte');
      for (const details of all('details', librarySheet)) details.open = false;
      renderLibraryFilterChoices();
    }
    if (name === 'sort') {
      for (const order of libraryOrders) order.setAttribute('aria-pressed', String(order.dataset.libraryOrder === (scope === 'decouverte' ? discoveryPage.order : bookSort)));
      // « Date de lecture » n'a de sens que pour les livres lus.
      for (const order of libraryOrders) if (order.dataset.libraryOrder === 'read') order.hidden = scope !== 'finished';
    }
    if (scope === 'decouverte') root.append(dialog);
    dialog.showModal();
    if (name !== 'filters') {
      const bounds = libraryInvoker.getBoundingClientRect();
      dialog.style.top = `${Math.max(8, Math.min(bounds.bottom + 7, innerHeight - dialog.offsetHeight - 8))}px`;
      dialog.style.right = `${Math.max(8, innerWidth - bounds.right)}px`;
    }
  }

  for (const control of all('[data-library-open]')) control.addEventListener('click', () => openLibraryDialog(control.dataset.libraryOpen, control));
  for (const dialog of libraryDialogs.values()) {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (!dialog.open && dialog.parentNode === root) libraryDialogHomes.get(dialog).after(dialog);
      if (![...libraryDialogs.values()].some(item => item.open)) libraryInvoker?.focus({preventScroll: true});
    });
  }
  libraryHeart.addEventListener('change', refreshLibraryReset);
  libraryReset.addEventListener('click', () => {
    libraryDraft = emptyFilters();
    libraryHeart.checked = false;
    renderLibraryFilterChoices();
  });
  find('[data-library-apply]').addEventListener('click', () => {
    librarySheet.close();
    if (scope === 'decouverte') {
      discoveryPage.setFilters(libraryDraft, libraryHeart.checked);
    } else {
      favoritesOnly = libraryHeart.checked;
      applyFilters(libraryDraft);
    }
  });
  for (const order of libraryOrders) order.addEventListener('click', () => {
    if (scope === 'decouverte') {
      libraryDialogs.get('sort').close();
      discoveryPage.setOrder(order.dataset.libraryOrder);
      return;
    }
    bookSort = order.dataset.libraryOrder;
    for (const catalogue of catalogues.values()) catalogue.sort = bookSort;
    libraryDialogs.get('sort').close();
    renderContent();
    savePreferences().catch(showStorageError);
  });

  const viewFace = find('.catalogue-view-switch-face', viewSwitch);
  viewSwitch.addEventListener('click', async () => {
    if (viewSwitch.hasAttribute('data-turning')) return;
    const origin = catalogueMode;
    const advance = () => {
      selectCatalogueMode(nextCatalogueMode[catalogueMode]);
      announce(catalogueModeLabels[catalogueMode]);
    };
    if (sectionMotion.matches || !viewFace.animate) {
      advance();
      return;
    }
    const start = getComputedStyle(viewFace).transform;
    viewSwitch.setAttribute('data-turning', '');
    const outgoing = viewFace.animate([{transform: start}, {transform: 'rotateY(90deg)'}],
      {duration: 230, easing: 'ease-in', fill: 'forwards'});
    try {
      await outgoing.finished;
      if (viewSwitch.hidden || catalogueView.hidden || catalogueMode !== origin) return;
      advance();
      outgoing.cancel();
      if (!sectionMotion.matches) await viewFace.animate([{transform: 'rotateY(-90deg)'}, {transform: 'rotateY(0deg)'}],
        {duration: 230, easing: 'ease-out'}).finished;
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    } finally {
      outgoing.cancel();
      viewSwitch.removeAttribute('data-turning');
    }
  });

  function updateLibraryOrganising() {
    const on = arranging();
    root.toggleAttribute('data-library-organising', Boolean(libraryOrganising));
    root.toggleAttribute('data-library-arranging', on);
    root.toggleAttribute('data-library-renaming', renaming());
    arrangeBar.hidden = !on && !renaming();
    arrangeBar.setAttribute('aria-label', on ? 'Ranger mes livres' : 'Renommer un dossier');
    arrangeStrip.hidden = !on;
    if (on) return;
    arranged.clear();
    arrangeLit = undefined;
    arrangeProblem = '';
  }

  function replaceLibraryFolders(next) {
    folders = next;
    for (const [index, entry] of folderTrail.entries()) {
      const folder = folders.find(item => item.id === entry.folder.id);
      if (!folder) { folderTrail.length = index; break; }
      entry.folder = folder;
      if (index > 0) entry.title = folderTrail[index - 1].folder.name;
    }
  }

  // Renommer un dossier (choix de la lectrice, 28 déc.) : les noms sont soulignés, le nouveau s'écrit dans une petite fenêtre.
  let renamedFolder; // dossier ouvert dans la petite fenêtre
  let renamedLit; // dossier qui vient de changer de nom
  let renamedLitTimer;

  function renaming() { return libraryOrganising === 'rename' && inLibraryCatalogue(); }

  function openFolderRename(folder) {
    if (librarySaving) return;
    renamedFolder = folder;
    renameInput.value = folder.name;
    renameError.textContent = '';
    renameDialog.showModal();
    renameInput.focus({preventScroll: true});
    renameInput.select();
  }

  function closeFolderRename() {
    if (librarySaving || !renameDialog.open) return;
    renameDialog.close();
    all('[data-library-rename]', folderGrid).find(item => item.dataset.libraryRename === renamedFolder?.id)?.focus({preventScroll: true});
  }

  async function saveFolderRename() {
    if (librarySaving) return;
    const name = renameInput.value.trim().replace(/\s+/g, ' ');
    const nameKey = key(name);
    const refuse = text => { renameError.textContent = text; renameInput.focus(); };
    if (!nameKey) { refuse('Écris un nom.'); return; }
    if (name === renamedFolder.name) { closeFolderRename(); return; }
    librarySaving = true;
    renameInput.readOnly = true;
    renameSave.disabled = true;
    let problem = '';
    try {
      const result = await storage.renameFolder(renamedFolder.id, name, nameKey);
      if (result.outcome) problem = result.outcome === 'duplicate' ? 'Ce nom est déjà utilisé ici.' : 'Ce dossier est indisponible.';
      else replaceLibraryFolders(result.folders);
    } catch {
      problem = 'Le nom n’a pas pu être enregistré.';
    }
    librarySaving = false;
    renameInput.readOnly = false;
    renameSave.disabled = false;
    if (problem) { refuse(problem); return; }
    clearTimeout(renamedLitTimer);
    renamedLit = renamedFolder.id;
    renderContent();
    closeFolderRename();
    announce('Dossier renommé.');
    renamedLitTimer = setTimeout(() => {
      renamedLit = undefined;
      delete find('[data-lit]', folderGrid)?.dataset.lit;
    }, 2800);
  }

  find('[data-rename-form]', renameDialog).addEventListener('submit', event => {
    event.preventDefault();
    void saveFolderRename();
  });
  find('[data-rename-cancel]', renameDialog).addEventListener('click', closeFolderRename);
  renameDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeFolderRename();
  });
  renameDialog.addEventListener('pointerdown', event => {
    if (event.target === renameDialog) event.preventDefault();
  });
  renameDialog.addEventListener('click', event => {
    if (event.target === renameDialog) closeFolderRename();
  });

  // Ranger mes livres (choix de la lectrice, 28 déc.) : les dossiers restent accrochés en haut, on coche
  // plusieurs livres, puis toucher un dossier les range tous. Sans livre coché, toucher un dossier l'ouvre.
  const arranged = new Map(); // id du livre → dossier d'où il part (null : sans dossier)
  let arrangeLit; // dossier qui vient de recevoir des livres (null : sans dossier)
  let arrangeLitTimer;
  let arrangeProblem = '';

  function arranging() { return libraryOrganising === 'move' && inLibraryCatalogue(); }

  // Nombre de livres par dossier, sous-dossiers compris ; la clé null compte les livres sans dossier.
  function countByFolder(list) {
    const byId = new Map(folders.map(folder => [folder.id, folder]));
    const counts = new Map();
    for (const book of list) {
      const seen = new Set();
      for (const id of book.folderIds ?? []) {
        for (let folder = byId.get(id); folder && !seen.has(folder.id); folder = byId.get(folder.parent)) seen.add(folder.id);
      }
      if (!seen.size) seen.add(null);
      for (const id of seen) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }

  // Un dossier vide se propose aussi ; un dossier de mangas ne se propose pas pour les romans.
  function foldersOfKind() {
    const kind = countByFolder(books.filter(inLibraryKind));
    const every = countByFolder(books);
    return folder => kind.has(folder.id) || !every.has(folder.id);
  }

  function arrangeTargets() {
    const useful = foldersOfKind();
    const inside = id => childFolders(id).filter(useful);
    const here = currentFolder();
    let list = inside(folderParent());
    if (here) {
      const parent = folders.find(folder => folder.id === here.parent);
      if (!list.length) list = inside(parent?.id ?? libraryFolderRoot).filter(folder => folder.id !== here.id);
      list.push(...(parent ? [parent] : []), null);
    }
    const shown = countByFolder(books.filter(book => inLibraryKind(book) && (libraryLists[scope]?.includes(book) ?? true)));
    return list.map(folder => ({folder, count: shown.get(folder?.id ?? null) ?? 0, deeper: folder !== null && inside(folder.id).length > 0}));
  }

  function renderArrangeStrip() {
    if (!arranging()) { arrangeStrip.replaceChildren(); return; }
    const place = currentFolder()?.id ?? '';
    const left = arrangeStrip.dataset.place === place ? arrangeStrip.scrollLeft : 0;
    arrangeStrip.dataset.place = place;
    arrangeStrip.replaceChildren(...arrangeTargets().map(({folder, count, deeper}) => {
      const item = el('li', 'library-arrange-folder');
      const name = folder?.name ?? 'Sans dossier';
      const main = button('', 'library-arrange-target', () => arranged.size ? arrangeInto(folder) : arrangeOpen(folder));
      main.dataset.arrangeTarget = folder?.id ?? '';
      main.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7V3.8h12.8q1.6 0 1.6 1.5V9M2 18.8V8.6A2.6 2.6 0 0 1 4.6 6h4.6c1 0 1.7.5 2.4 1.4l.8 1h6.7a2.8 2.8 0 0 1 2.9 2.8v7.6a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.8Z"/></svg>';
      main.append(el('span', 'library-arrange-name', name));
      if (arrangeLit !== undefined && arrangeLit === (folder?.id ?? null)) {
        item.dataset.lit = '';
        main.append(el('span', 'library-arrange-count', countLabel(count)));
      }
      item.append(main);
      // La flèche ouvre toujours le dossier, même avec des livres cochés : on peut les ranger plus loin.
      if (deeper) {
        const open = button('', 'library-arrange-open', () => arrangeOpen(folder));
        open.setAttribute('aria-label', `Voir les dossiers de « ${name} »`);
        open.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.500 6 6 6-6 6"/></svg>';
        item.append(open);
      }
      return item;
    }));
    arrangeStrip.scrollLeft = left;
  }

  function updateArrangeBar() {
    if (renaming()) {
      root.removeAttribute('data-arrange-ready');
      arrangeCovers.replaceChildren();
      arrangeCovers.hidden = true;
      arrangeClear.hidden = true;
      arrangeText.textContent = 'Touche un dossier';
    }
    if (!arranging()) return;
    const byId = new Map(books.map(book => [book.id, book]));
    for (const id of arranged.keys()) if (!byId.has(id)) arranged.delete(id);
    const count = arranged.size;
    root.toggleAttribute('data-arrange-ready', count > 0);
    arrangeBar.toggleAttribute('aria-busy', librarySaving);
    const picked = [...arranged.keys()].slice(-3);
    const kept = new Map([...arrangeCovers.children].map(cover => [cover.dataset.arrangeCover, cover]));
    arrangeCovers.replaceChildren(...picked.map(id => {
      if (kept.has(id)) return kept.get(id);
      const cover = el('span', '');
      cover.dataset.arrangeCover = id;
      cover.append(catalogueCover(byId.get(id)));
      return cover;
    }));
    arrangeCovers.hidden = !count;
    const text = arrangeProblem || (count ? `${count} ${count > 1 ? 'cochés' : 'coché'}`
      : find('[data-arrange-book]', catalogueOutput) ? 'Touche les livres à ranger' : 'Touche un dossier pour l’ouvrir');
    if (arrangeText.textContent !== text) arrangeText.textContent = text;
    arrangeClear.hidden = !count;
    for (const target of all('[data-arrange-target]', arrangeStrip)) {
      const name = find('.library-arrange-name', target).textContent;
      target.setAttribute('aria-label', count ? `Ranger dans « ${name} »` : `Ouvrir « ${name} »`);
    }
  }

  function toggleArranged(book, tile) {
    if (librarySaving) return;
    if (!arranged.delete(book.id)) arranged.set(book.id, currentFolder()?.id ?? null);
    arrangeProblem = '';
    tile.setAttribute('aria-pressed', String(arranged.has(book.id)));
    updateArrangeBar();
  }

  function arrangeOpen(folder) {
    if (librarySaving) return;
    const byId = new Map(folders.map(item => [item.id, item]));
    const path = [];
    for (let step = folder; step && !path.includes(step); step = byId.get(step.parent)) path.unshift(step);
    const title = folderTrail[0]?.title ?? catalogueTitleText();
    folderTrail.splice(0, folderTrail.length, ...path.map((step, depth) => ({
      folder: step, title: depth ? path[depth - 1].name : title, query: '', top: 0, mode: 'collections',
    })));
    renderContent();
    expandVisibleCatalogueSections();
    window.scrollTo({top: 0, behavior: 'instant'});
    announce(folder ? `Dossier « ${folder.name} ».` : 'Tous les dossiers.');
  }

  async function arrangeInto(folder) {
    if (librarySaving || !arranged.size) return;
    const to = folder?.id ?? null;
    librarySaving = true;
    arrangeProblem = '';
    updateArrangeBar();
    let placed = 0;
    for (const [id, from] of [...arranged]) {
      if (from !== to) {
        try {
          const result = await storage.moveBook(id, from, to);
          if (result.outcome || !result.book) continue;
          const book = books.find(item => item.id === id);
          if (book) Object.assign(book, result.book);
        } catch { continue; }
      }
      arranged.delete(id);
      placed += 1;
    }
    librarySaving = false;
    if (!arranging()) { renderContent(); return; }
    const left = arranged.size;
    if (left) arrangeProblem = left > 1 ? `${left} livres pas rangés, réessaie` : '1 livre pas rangé, réessaie';
    const before = !sectionMotion.matches ? catalogueTilePositions() : null;
    clearTimeout(arrangeLitTimer);
    arrangeLit = placed ? to : undefined;
    renderContent();
    if (before) animateCatalogue(before);
    const target = all('[data-arrange-target]', arrangeStrip).find(item => item.dataset.arrangeTarget === (to ?? ''));
    target?.focus({preventScroll: true});
    target?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: sectionMotion.matches ? 'auto' : 'smooth'});
    if (!placed) return;
    announce(`${countLabel(placed)} ${placed > 1 ? 'rangés' : 'rangé'} dans « ${folder?.name ?? 'Sans dossier'} ».`);
    arrangeLitTimer = setTimeout(() => {
      arrangeLit = undefined;
      delete find('[data-lit]', arrangeStrip)?.dataset.lit;
    }, 2800);
  }

  arrangeClear.addEventListener('click', () => {
    if (librarySaving) return;
    arranged.clear();
    arrangeProblem = '';
    for (const tile of all('[data-arrange-book]', catalogueOutput)) tile.setAttribute('aria-pressed', 'false');
    updateArrangeBar();
    arrangeDone.focus({preventScroll: true});
  });
  arrangeDone.addEventListener('click', () => {
    if (librarySaving) return;
    libraryOrganising = '';
    renderContent();
    if (!libraryTools.hidden) libraryTools.focus({preventScroll: true});
  });
  // Les trois points, seulement dans les dossiers (choix de la lectrice, 28 déc.).
  libraryToolsMenu.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    const box = libraryTools.getBoundingClientRect();
    libraryToolsMenu.style.top = `${Math.round(box.bottom + 6)}px`;
    libraryToolsMenu.style.right = `${Math.max(8, Math.round(document.documentElement.clientWidth - box.right))}px`;
    find('[data-library-tool="rename"]', libraryToolsMenu).hidden = !find('[data-folder-id]', folderGrid);
  });
  libraryToolsMenu.addEventListener('toggle', event => {
    libraryTools.setAttribute('aria-expanded', String(event.newState === 'open'));
  });
  // Toucher à côté ferme la petite fenêtre, sans ouvrir le livre ou le dossier qui est dessous.
  let libraryToolsAside = false;
  document.addEventListener('pointerdown', event => {
    libraryToolsAside = libraryToolsMenu.matches(':popover-open') && !libraryToolsMenu.contains(event.target) && !libraryTools.contains(event.target);
    if (libraryToolsAside) event.stopPropagation();
  }, true);
  document.addEventListener('click', event => {
    if (!libraryToolsAside || event.detail === 0) return;
    libraryToolsAside = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  window.addEventListener('scroll', () => {
    if (libraryToolsMenu.matches(':popover-open')) libraryToolsMenu.hidePopover();
  }, {passive: true});
  for (const tool of all('[data-library-tool]', libraryToolsMenu)) tool.addEventListener('click', () => {
    libraryToolsMenu.hidePopover();
    if (librarySaving) return;
    const choice = tool.dataset.libraryTool;
    if (choice === 'create') {
      openFolderEditor({trigger: libraryTools, destination: folderParent()});
      return;
    }
    libraryOrganising = choice;
    renderContent();
    expandVisibleCatalogueSections();
    window.scrollTo({top: 0, behavior: 'instant'});
    arrangeDone.focus({preventScroll: true});
    announce(choice === 'move' ? 'Coche les livres à ranger, puis touche un dossier.' : 'Touche un dossier pour changer son nom.');
  });

  function moveWithinCatalogue() {
    closeFolderForm();
    showWindow();
    resetCatalogueSections();
    renderContent();
    window.scrollTo({top: 0, behavior: 'auto'});
    animateCatalogueSections();
    catalogueTitle.focus({preventScroll: true});
  }

  function openFolder(folder) {
    const insideLibrary = inLibraryCatalogue();
    const field = insideLibrary ? search : catalogueSearch;
    folderTrail.push({
      folder, title: catalogueTitleText(), query: field.value,
      top: window.scrollY, mode: catalogueMode,
    });
    catalogueMode = insideLibrary ? 'collections' : 'overview';
    field.value = '';
    if (!insideLibrary) {
      moveWithinCatalogue();
      return;
    }
    closeFolderForm();
    showWindow();
    renderContent();
    expandVisibleCatalogueSections();
    libraryFolderPath.querySelector('[aria-current]').focus({preventScroll: true});
  }

  function returnFromFolder(depth = folderTrail.length - 1) {
    const entry = folderTrail[depth];
    folderTrail.length = depth;
    closeFolderForm();
    showWindow();
    const insideLibrary = inLibraryCatalogue();
    const field = insideLibrary ? search : catalogueSearch;
    field.value = entry.query;
    catalogueMode = entry.mode;
    renderContent();
    expandVisibleCatalogueSections();
    window.scrollTo({top: entry.top, behavior: 'auto'});
    const card = all('[data-folder-id]', folderGrid).find(item => item.dataset.folderId === entry.folder.id);
    const focus = card && !card.closest('[hidden], [inert]') ? card : insideLibrary ? libraryToggle : catalogueBack;
    (focus.hidden ? field : focus).focus({preventScroll: true});
  }

  function renderFolderPath() {
    const show = inLibraryCatalogue() && folderTrail.length > 0;
    libraryFolderPath.hidden = !show;
    if (!show) {
      libraryFolderPath.replaceChildren();
      return;
    }
    const list = el('ol', 'library-path-list');
    const levels = ['Dossiers', ...folderTrail.map(entry => entry.folder.name)];
    levels.forEach((name, depth) => {
      const item = el('li', '');
      if (depth) {
        const divider = el('span', 'library-path-divider', '›');
        divider.setAttribute('aria-hidden', 'true');
        item.append(divider);
      }
      if (depth === folderTrail.length) {
        const current = el('span', 'library-path-current', name);
        current.setAttribute('aria-current', 'location');
        current.tabIndex = -1;
        item.append(current);
      } else {
        const back = button(name, 'library-path-link', () => {
          if (arranging()) arrangeOpen(depth ? folderTrail[depth - 1].folder : null);
          else returnFromFolder(depth);
        });
        item.append(back);
      }
      list.append(item);
    });
    libraryFolderPath.replaceChildren(list);
  }

  function createFolderArt(folder) {
    const genre = genreByName.get(folder.name);
    if (genre) return createArt(genre);
    if (folder.artIndex >= folderArtwork.length) {
      return createArt(genres[(folder.artIndex - folderArtwork.length) % genres.length]);
    }
    const art = el('span', 'art folder-mask');
    art.dataset.artwork = folderArtwork[folder.artIndex];
    return art;
  }

  // Position des illustrations dans l’atlas, de gauche à droite.
  const folderInkIndex = new Map([
    ['romantasy', 0], ['romance paranormale', 1], ['dark romance', 2], ['romance psychologique', 3],
    ['dark academia', 4], ['romance sportive', 5], ['romance contemporaine', 6], ['romance universitaire', 7],
    ['thriller', 8], ['romantic suspense', 9], ['romance', 10], ['fantasy', 11],
    ['manga', 12], ['fiction contemporaine', 13], ['science-fiction', 14], ['horreur', 15],
    ['fiction historique', 16], ['aventure', 17], ['poesie', 18], ['theatre', 19],
    ['documentaire / non-fiction', 20], ['essai', 21], ['developpement personnel', 22], ['memoires / temoignage', 23],
  ]);
  const folderInkByFamily = {
    5: 6, 6: 5, 7: 9, 8: 16, 9: 1, 10: 11, 11: 14, 12: 8, 13: 15,
    14: 16, 15: 13, 16: 17, 17: 3, 18: 19, 19: 10, 20: 18, 21: 19,
    22: 23, 23: 23, 24: 21, 25: 8, 26: 22, 27: 20,
  };
  const folderInkByLabel = new Map();
  for (const [family, names] of Object.entries(families)) {
    for (const name of names) {
      const label = key(name);
      if (!folderInkByLabel.has(label)) folderInkByLabel.set(label, folderInkByFamily[family]);
    }
  }
  for (const genre of genres) {
    const drawing = folderInkByFamily[genre.groups[0]];
    if (drawing === undefined) continue;
    for (const name of [genre.name, ...genre.observed]) {
      const label = key(name);
      if (!folderInkByLabel.has(label)) folderInkByLabel.set(label, drawing);
    }
  }
  const folderInkThemes = [
    [/romance.*(?:academ|campus|universit|college)|campus novel/, 7],
    [/dark academia|academie sombre|gothique/, 4],
    [/romance.*psycholog/, 3],
    [/hockey|football|tennis|basket|sport|rugby|boxe|patinage|baseball/, 5],
    [/policier|thriller|mystere|enquete|true crime|serial killer/, 8],
    [/espion|mafia|yakuza|bratva|cartel|crime organise|suspense/, 9],
    [/vampire|loup-garou|fantome|paranormal|sorciere/, 1],
    [/epouvante|fantastique|horreur|occult|hantise/, 15],
    [/manga|bande dessinee|graphic novel|manhwa/, 12],
    [/dystop|science[- ]fiction|cyberpunk|cosmi|spatial|space opera|robot|uchronie/, 14],
    [/fantasy|dragon|ensorcel/, 11],
    [/historique|antiquite|medieval|regence|renaissance|victorien|mondiale/, 16],
    [/voyage|exploration|expedition|aventure|maritime|survie/, 17],
    [/poesie|sonnet|slam|haiku|lyrique/, 18],
    [/theatre|humour|comedie|satire|parodie/, 19],
    [/science|technolog|philosophie|essai/, 21],
    [/documentaire|non-fiction|nature|ecologie/, 20],
    [/developpement personnel|confiance en soi|mindfulness/, 22],
    [/biographie|memoire|temoignage|journal/, 23],
    [/romance/, 10],
  ];

  function folderMedallion(folder) {
    const name = key(folder.name);
    const theme = folderInkThemes.find(([pattern]) => pattern.test(name))?.[1];
    const index = folderInkIndex.get(name) ?? theme ?? folderInkByLabel.get(name) ?? 23;
    const art = el('span', 'folder-genre-art');
    art.innerHTML = '<svg class="folder-medallion" viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path class="folder-medallion-ring" d="M16 46a22 22 0 1 1 20 0" stroke-width=".75"/></svg>';
    const drawing = el('span', 'folder-literary-ink');
    drawing.style.setProperty('--ink-x', `${(index % 6) * 20}%`);
    drawing.style.setProperty('--ink-y', `${Math.floor(index / 6) * 100 / 3}%`);
    drawing.setAttribute('aria-hidden', 'true');
    art.append(drawing);
    return art;
  }

  function collectionTile(name, art, count, onClick) {
    const tile = button('', `genre${name.length > 18 ? ' long-name' : ''}`, onClick);
    const illustration = el('span', 'genre-illustration');
    illustration.setAttribute('aria-hidden', 'true');
    illustration.append(art);
    tile.append(illustration, el('span', 'genre-title', name));
    if (count > 0) tile.append(el('span', 'number-pill', countLabel(count)));
    return tile;
  }

  function folderGridItem(folder, count, open, illustrated = false) {
    const item = el('li');
    const rename = illustrated && renaming();
    const card = collectionTile(folder.name, illustrated ? folderMedallion(folder) : createFolderArt(folder), count,
      rename ? () => openFolderRename(folder) : open);
    card.dataset.folderId = folder.id;
    item.append(card);
    if (!rename) return item;
    item.className = 'library-rename-item';
    card.dataset.libraryRename = folder.id;
    card.setAttribute('aria-label', `Renommer « ${folder.name} »`);
    if (renamedLit === folder.id) card.dataset.lit = '';
    // Comme pour ranger : la petite flèche ouvre un dossier qui en contient d'autres.
    if (childFolders(folder.id).some(foldersOfKind())) {
      const browse = button('', 'library-rename-open', open);
      browse.setAttribute('aria-label', `Voir les dossiers de « ${folder.name} »`);
      browse.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.500 6 6 6-6 6"/></svg>';
      item.append(browse);
    }
    return item;
  }

  function bookFolderEntries(parent) {
    const folderIds = new Set(folders.map(folder => folder.id));
    return folders.filter(folder => parent ? folder.parent === parent : !folderIds.has(folder.parent));
  }

  function bookFolderCards(parent, open) {
    const entries = bookFolderEntries(parent);
    const names = new Map();
    for (const folder of entries) names.set(key(folder.name), (names.get(key(folder.name)) ?? 0) + 1);
    return entries.map(folder => {
      const item = folderGridItem(folder, 0, () => open(folder));
      if (names.get(key(folder.name)) > 1) {
        item.firstElementChild.append(el('span', 'book-folder-origin', folderRootTitle(folder.parent)));
      }
      return item;
    });
  }

  function collectionEntries() {
    const children = childFolders(folderParent());
    if (!children.length) return [];
    const byId = new Map(folders.map(folder => [folder.id, folder]));
    const counts = new Map();
    const libraryList = inLibraryCatalogue() ? libraryLists[scope] : null;
    const filterFolders = libraryList && (countFilters(activeFilters()) > 0 || heartsOnly());
    const folderBooks = filterFolders ? filterBooks(false) : libraryList ? books.filter(inLibraryKind) : books.filter(book => !hiddenChapter(book));
    for (const book of folderBooks) {
      if (libraryList && !libraryList.includes(book)) continue;
      if (filterFolders && heartsOnly() && !hasHeart(book)) continue;
      const visited = new Set();
      for (const id of book.folderIds ?? []) {
        let folder = byId.get(id);
        while (folder && !visited.has(folder.id)) {
          visited.add(folder.id);
          counts.set(folder.id, (counts.get(folder.id) ?? 0) + 1);
          folder = byId.get(folder.parent);
        }
      }
    }
    return children.filter(folder => counts.has(folder.id)).map(folder => ({folder, count: counts.get(folder.id)}));
  }

  function drawCollections() {
    const entries = collectionEntries();
    folderEmpty.hidden = entries.length > 0;
    folderGrid.hidden = !entries.length;
    folderGrid.replaceChildren(...entries.map(({folder, count}) => folderGridItem(folder, count,
      () => openFolder(folder), true)));
    renderArrangeStrip();
    refreshIcons();
  }

  function closeFolderForm(focusBack = false) {
    if (!folderDialog.open) return;
    folderRequest += 1;
    bookFolderForm = undefined;
    folderDialog.close();
    if (folderFormTrigger === folderButton) folderButton.setAttribute('aria-expanded', 'false');
    if (focusBack) folderFormTrigger.focus({preventScroll: true});
  }

  function showFolderFeedback(text = '', state = '') {
    folderFeedback.dataset.state = state;
    const created = state === 'success';
    folderCreated.hidden = !created;
    folderCreatedPath.textContent = created ? text : '';
    folderFeedbackText.textContent = created ? '' : text;
    folderName.setAttribute('aria-invalid', String(state === 'invalid'));
  }

  function folderRootTitle(id) {
    if (id.startsWith('genre:')) return id.slice('genre:'.length);
    return libraryLists[id.slice('list:'.length)]?.title ?? 'Mes collections';
  }

  function folderLocationLabel(id) {
    const folder = folders.find(item => item.id === id);
    return folder ? folderPath(folder, true) : folderRootTitle(id);
  }

  function showFolderScreen(screen, focus) {
    folderDialog.dataset.folderScreen = screen;
    for (const panel of all('[data-folder-panel]', folderDialog)) panel.hidden = panel.dataset.folderPanel !== screen;
    folderFormTitle.textContent = {create: 'Ajouter un dossier', index: 'Genres et sous-genres', location: 'Créer dans'}[screen];
    find('[data-folder-heading-icon]').hidden = screen !== 'create';
    find('[data-folder-panel-back]').hidden = screen === 'create';
    if (screen === 'create') {
      const label = bookFolderForm && folderDestination === bookFolderForm.home
        ? 'Mes collections' : folderLocationLabel(folderDestination);
      find('[data-folder-destination]').textContent = label;
    }
    focus?.focus({preventScroll: true});
  }

  function showFolderLocation(id) {
    if (libraryFolderRoots.has(id)) id = libraryFolderRoot;
    const folder = folders.find(item => item.id === id);
    folderBrowsing = bookFolderForm && !folder ? bookFolderForm.home : id;
    find('[data-folder-location-path]').textContent = bookFolderForm && !folder ? 'Mes collections' : folderLocationLabel(id);
    find('[data-folder-location-back]').hidden = !folder;
    const cards = bookFolderForm
      ? bookFolderCards(folder?.id ?? null, child => showFolderLocation(child.id))
      : childFolders(id).map(item => folderGridItem(item, 0, () => showFolderLocation(item.id)));
    find('[data-folder-location-cards]').replaceChildren(...cards);
    find('[data-folder-location-empty]').hidden = cards.length > 0;
    showFolderScreen('location', find('[data-folder-choose-location]'));
    refreshIcons();
  }

  function setFolderParentMenu(open) {
    folderParentMenu.hidden = !open;
    folderIndexResults.hidden = open;
    folderParentTrigger.setAttribute('aria-expanded', String(open));
    if (open) find('[aria-pressed="true"]', folderParentMenu)?.focus();
  }

  function renderFolderIndex() {
    const values = folderIndexMode === 'subgenre' && folderIndexParent
      ? sorted(subgenresOf(genreByName.get(folderIndexParent))) : options[folderIndexMode];
    const results = values.filter(value => optionKeyMatches(value, folderIndexSearch.value)).map(value => {
      const item = button('', 'catalogue-folder-index-choice', () => {
        folderName.value = value;
        showFolderFeedback();
        showFolderScreen('create', folderName);
      });
      item.append(el('span', '', value), icon('plus'));
      return item;
    });
    if (!results.length) results.push(el('p', 'catalogue-folder-picker-empty',
      folderIndexMode === 'genre' ? 'Aucun genre trouvé.' : 'Aucun sous-genre trouvé.'));
    folderIndexResults.replaceChildren(...results);
    folderIndexResults.scrollTop = 0;
    refreshIcons();
  }

  function selectFolderIndexMode(mode) {
    folderIndexMode = mode;
    folderIndexSearch.value = folderIndexQueries[mode];
    const label = mode === 'genre' ? 'Rechercher un genre' : 'Rechercher un sous-genre';
    folderIndexSearch.setAttribute('aria-label', label);
    folderIndexSearch.placeholder = label + '…';
    find('[data-folder-parent-picker]').hidden = mode === 'genre';
    for (const choice of all('[data-folder-index-mode]', folderDialog)) {
      choice.setAttribute('aria-pressed', String(choice.dataset.folderIndexMode === mode));
    }
    setFolderParentMenu(false);
    renderFolderIndex();
  }

  function selectFolderIndexParent(value) {
    folderIndexParent = value;
    find('[data-folder-parent-value]').textContent = value || 'Tous les genres';
    for (const option of all('button', folderParentMenu)) {
      option.setAttribute('aria-pressed', String(option.dataset.folderParentOption === value));
    }
    setFolderParentMenu(false);
    renderFolderIndex();
  }

  function renderFolderParents() {
    folderParentMenu.replaceChildren(...['', ...options.genre.filter(value => subgenresOf(genreByName.get(value)).length)].map(value => {
      const option = button('', 'catalogue-folder-parent-option', () => {
        selectFolderIndexParent(value);
        folderParentTrigger.focus({preventScroll: true});
      });
      option.dataset.folderParentOption = value;
      option.setAttribute('aria-pressed', String(value === folderIndexParent));
      option.append(icon(value ? 'folder' : 'folders'), el('span', '', value || 'Tous les genres'), icon('check'));
      return option;
    }));
  }

  find('[data-folder-open-index]').addEventListener('click', () => {
    renderFolderParents();
    selectFolderIndexMode(folderIndexMode);
    showFolderScreen('index', folderIndexSearch);
  });
  for (const choice of all('[data-folder-index-mode]', folderDialog)) {
    choice.addEventListener('click', () => selectFolderIndexMode(choice.dataset.folderIndexMode));
  }
  folderIndexSearch.addEventListener('input', () => {
    folderIndexQueries[folderIndexMode] = folderIndexSearch.value;
    setFolderParentMenu(false);
    renderFolderIndex();
  });
  folderParentTrigger.addEventListener('click', () => setFolderParentMenu(folderParentMenu.hidden));
  folderDialog.addEventListener('pointerdown', event => {
    if (!folderParentMenu.hidden && !event.target.closest('[data-folder-parent-picker]')) setFolderParentMenu(false);
  });
  find('[data-folder-open-location]').addEventListener('click', () => showFolderLocation(folderDestination));
  find('[data-folder-location-back]').addEventListener('click', () => {
    const folder = folders.find(item => item.id === folderBrowsing);
    if (folder) showFolderLocation(folder.parent);
  });
  find('[data-folder-choose-location]').addEventListener('click', () => {
    folderDestination = folderBrowsing;
    showFolderFeedback();
    showFolderScreen('create', find('[data-folder-open-location]'));
  });
  find('[data-folder-panel-back]').addEventListener('click', () => {
    const control = folderDialog.dataset.folderScreen === 'location' ? '[data-folder-open-location]' : '[data-folder-open-index]';
    showFolderScreen('create', find(control));
  });

  async function createLibraryFolder(name, parent) {
    const nameKey = key(name);
    if (libraryFolderRoots.has(parent)) {
      parent = libraryFolderRoot;
      if (childFolders(parent).some(folder => (folder.nameKey ?? key(folder.name)) === nameKey)) return null;
    }
    if (parent.startsWith('folder:') && !folders.some(folder => folder.id === parent)) throw Error('Dossier parent introuvable.');
    const id = `folder:${crypto.randomUUID()}`;
    const result = await storage.createFolder({name, nameKey, parent, id});
    folders = result.folders;
    if (!catalogueView.hidden) drawCollections();
    return result.created ? folders.find(folder => folder.id === id) : null;
  }

  function openFolderEditor({trigger = folderButton, destination, home, onCreated}) {
    if (folderDialog.open) return;
    showWindow();
    folderFormTrigger = trigger;
    bookFolderForm = onCreated ? {home, onCreated} : undefined;
    folderDestination = destination;
    folderIndexMode = 'genre';
    folderIndexParent = '';
    folderIndexQueries.genre = folderIndexQueries.subgenre = '';
    find('[data-folder-parent-value]').textContent = 'Tous les genres';
    setFolderParentMenu(false);
    showFolderScreen('create');
    folderName.value = '';
    folderName.readOnly = false;
    folderSubmit.disabled = false;
    find('[data-folder-open-index]').disabled = false;
    find('[data-folder-open-location]').disabled = false;
    showFolderFeedback();
    if (trigger === folderButton) folderButton.setAttribute('aria-expanded', 'true');
    folderDialog.showModal();
  }
  folderButton.addEventListener('click', () => {
    openFolderEditor({destination: scope === 'favorites' ? 'list:all' : folderParent()});
  });
  find('[data-folder-close]').addEventListener('click', () => closeFolderForm(true));
  folderDialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (folderDialog.dataset.folderScreen === 'index' && !folderParentMenu.hidden) {
      setFolderParentMenu(false);
      folderParentTrigger.focus({preventScroll: true});
    } else if (folderDialog.dataset.folderScreen !== 'create') {
      const control = folderDialog.dataset.folderScreen === 'location' ? '[data-folder-open-location]' : '[data-folder-open-index]';
      showFolderScreen('create', find(control));
    } else closeFolderForm(true);
  });
  folderDialog.addEventListener('click', event => {
    if (event.target !== folderDialog) return;
    const {left, right, top, bottom} = folderDialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
      closeFolderForm(true);
    }
  });
  folderName.addEventListener('input', () => showFolderFeedback());
  folderForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (folderSubmit.disabled) return;
    const name = folderName.value.trim();
    if (!name) {
      showFolderFeedback('Donne un nom à ton dossier.', 'invalid');
      folderName.focus({preventScroll: true});
      return;
    }
    const parent = folderDestination;
    if (parent.startsWith('folder:') && !folders.some(folder => folder.id === parent)) {
      folderDestination = bookFolderForm?.home ?? (scope === 'favorites' ? 'list:all' : folderParent());
      if (!folders.some(folder => folder.id === folderDestination) && folderDestination.startsWith('folder:')) folderDestination = 'list:all';
      showFolderScreen('create', find('[data-folder-open-location]'));
      showFolderFeedback('Ce dossier a été retiré. Choisis un nouvel emplacement.', 'error');
      return;
    }
    const destination = folderLocationLabel(parent);
    const request = ++folderRequest;
    showFolderFeedback();
    folderName.readOnly = true;
    folderSubmit.disabled = true;
    find('[data-folder-open-index]').disabled = true;
    find('[data-folder-open-location]').disabled = true;
    try {
      const created = await createLibraryFolder(name, parent);
      if (request !== folderRequest) return;
      if (created) {
        if (bookFolderForm) {
          const {onCreated} = bookFolderForm;
          closeFolderForm();
          onCreated(created, destination);
          return;
        }
        showFolderFeedback(`${name} · ${destination}`, 'success');
        folderName.value = '';
      } else {
        showFolderFeedback('Un dossier porte déjà ce nom ici.', 'invalid');
      }
    } catch {
      showStorageError();
      if (request === folderRequest) showFolderFeedback('Le dossier n’a pas pu être créé.', 'error');
    } finally {
      if (request === folderRequest) {
        folderName.readOnly = false;
        folderSubmit.disabled = false;
        find('[data-folder-open-index]').disabled = false;
        find('[data-folder-open-location]').disabled = false;
        folderName.focus({preventScroll: true});
      }
    }
  });
  function folderPath(folder, includeRoot = false) {
    const path = [];
    const byId = new Map(folders.map(item => [item.id, item]));
    const seen = new Set();
    let entry = folder;
    let parent = entry.parent;
    while (entry && !seen.has(entry.id)) {
      seen.add(entry.id);
      path.push(entry.name);
      parent = entry.parent;
      entry = byId.get(parent);
    }
    if (includeRoot && !entry) path.push(folderRootTitle(parent));
    return path.reverse().join(' › ');
  }

  function renderGrid() {
    const counts = new Map();
    const matching = filterBooks(false).filter(libraryLists[activeLibraryTab].includes);
    for (const book of matching) for (const name of book.genres) counts.set(name, (counts.get(name) ?? 0) + 1);
    const order = sort === 'alpha' ? [...genres].sort((a,b) => collator.compare(a.name,b.name)) : ownOrder;
    const visible = order.filter(genre => counts.has(genre.name));
    grid.replaceChildren(...visible.map(genre => {
      const tile = collectionTile(genre.name, createArt(genre), counts.get(genre.name), () => {
        if (tile.dataset.skipClick) { delete tile.dataset.skipClick; return; }
        categoryReturnTop = window.scrollY;
        setScope('genre', genre);
        catalogueTitle.focus({preventScroll: true});
      });
      tile.dataset.genre = genre.name;
      const item = el('li');
      item.append(tile);
      return item;
    }));
    if (!visible.length) {
      let message = books.length ? 'Aucune collection à afficher.' : 'Aucun livre dans la bibliothèque.';
      if (books.length && countFilters(activeFilters())) message = 'Aucune collection ne correspond aux filtres actifs.';
      grid.append(el('li','empty',message));
    }
  }

  // Un livre d'origine et ses spin-off se comptent en livres, pas en tomes.
  const isTome = book => !isSagaOrigin(book) && ['tome','intermediaire'].includes(sagaPlace(book));
  function sagaKey(book) {
    return `saga:${key(sagaGroup(book))}`;
  }

  function volumeNumber(book) {
    const volume = Number.parseFloat(String(book.volume ?? '').replace(',', '.'));
    return Number.isFinite(volume) ? volume : Infinity;
  }

  function volumeLabel(book) {
    return isSagaOrigin(book) ? '' : sagaPlaceLabel(book) || '';
  }

  function sagaGroups(matches) {
    const groups = new Map();
    for (const book of matches) {
      const id = sagaGroup(book) ? sagaKey(book) : `book:${book.id}`;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(book);
    }
    // Chaque saga suit le meilleur ordre de lecture (veille, numéros, dates de parution).
    return [...groups.values()].map(group => group.length > 1 ? sagaReadingOrder(group, releaseWatch?.lookup).sorted() : group);
  }

  /* Couvertures des grilles et listes. Les couvertures sont de grands PNG intégrés (data:) :
     les mettre telles quelles dans la page coûtait très cher à chaque affichage (changement de page
     lent, cases vides puis couvertures une à une). On affiche une version à la taille d'affichage,
     préparée une seule fois hors de l'écran principal (cover-thumbs.js) et gardée d'une ouverture
     à l'autre (Cache Storage). En attendant, la case reste teintée. */
  const COVER_PENDING = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%222%22 height=%223%22/%3E';
  function coverStore() {
    if (coverStore.state) return coverStore.state;
    const state = coverStore.state = {
      ready: new Map(), waiting: new Map(), owners: new WeakMap(), queue: [], jobs: new Map(),
      inflight: new Map(), busy: false, nextId: 1, worker: null, cache: null, cacheReady: false,
    };
    try {
      if (typeof OffscreenCanvas === 'function' && typeof Worker === 'function') {
        state.worker = new Worker('./cover-thumbs.js?v=2');
        state.worker.addEventListener('message', event => finishCoverJob(event.data));
        state.worker.addEventListener('error', () => { state.worker = null; });
      }
    } catch {
      state.worker = null;
    }
    (async () => {
      try {
        state.cache = await caches.open('entre-les-pages-couvertures-v1');
        // D'abord les couvertures à l'écran, montrées dès qu'elles sont lues ; les autres ensuite, par petits groupes.
        const take = async key => {
          if (state.ready.has(key)) return;
          const response = await state.cache.match(new URL(`couvertures-miniatures/${key}`, location.href));
          if (!response || state.ready.has(key)) return;
          state.ready.set(key, URL.createObjectURL(await response.blob()));
          if (state.waiting.has(key)) showCover(key);
        };
        await new Promise(resolve => setTimeout(resolve, 0));
        await Promise.all([...state.waiting.keys()].map(take));
        const kept = (await state.cache.keys()).map(request => new URL(request.url).pathname.split('/').pop());
        for (let at = 0; at < kept.length; at += 24) await Promise.all([...state.waiting.keys(), ...kept.slice(at, at + 24)].map(take));
      } catch {}
      state.cacheReady = true;
      for (const key of [...state.waiting.keys()]) if (state.ready.has(key)) showCover(key);
      pumpCoverQueue();
    })();
    return state;
  }
  function coverKey(data) {
    let hash = 2166136261;
    const middle = data.length >> 1;
    const sample = data.length > 6000 ? data.slice(0, 1500) + data.slice(middle, middle + 1500) + data.slice(-3000) : data;
    for (let index = 0; index < sample.length; index++) hash = Math.imul(hash ^ sample.charCodeAt(index), 16777619);
    return `${data.length.toString(36)}-${(hash >>> 0).toString(36)}`;
  }
  function showCover(key) {
    const state = coverStore();
    const url = state.ready.get(key);
    const imgs = state.waiting.get(key);
    state.waiting.delete(key);
    if (!url || !imgs) return;
    for (const img of imgs) if (state.owners.get(img) === key) {
      img.src = url;
      img.classList.remove('cover-pending');
    }
  }
  function setCover(img, data) {
    // Couverture rangée sur l'appareil (adresse blob:) : clé stable, le fichier part tel quel au préparateur.
    const stored = typeof data === 'string' && data.startsWith('blob:') ? globalThis.ElpCovers?.keyOf(data) : null;
    if (!stored && (typeof data !== 'string' || !data.startsWith('data:image/') || data.length < 20000)) {
      if (data) img.src = data;
      return;
    }
    const state = coverStore();
    const key = stored ? 'f-' + coverKey(stored) : coverKey(data);
    if (stored) data = globalThis.ElpCovers.blobOf(data);
    state.owners.set(img, key);
    const url = state.ready.get(key);
    if (url) {
      if (img.getAttribute('src') !== url) img.src = url;
      img.classList.remove('cover-pending');
      return;
    }
    img.src = COVER_PENDING;
    img.classList.add('cover-pending');
    if (!state.waiting.has(key)) state.waiting.set(key, new Set());
    state.waiting.get(key).add(img);
    queueCover(key, data, true);
  }
  function queueCover(key, data, urgent = false) {
    const state = coverStore();
    if (state.ready.has(key)) return;
    if (!state.jobs.has(key)) state.jobs.set(key, data);
    else if (!urgent || [...state.inflight.values()].includes(key)) return;
    const at = state.queue.indexOf(key);
    if (at >= 0) state.queue.splice(at, 1);
    state.queue[urgent ? 'unshift' : 'push'](key);
    pumpCoverQueue();
  }
  function pumpCoverQueue() {
    const state = coverStore();
    if (!state.cacheReady || state.busy) return;
    while (state.queue.length) {
      const key = state.queue.shift();
      if (state.ready.has(key)) { state.jobs.delete(key); showCover(key); continue; }
      const data = state.jobs.get(key);
      if (!data) continue;
      state.busy = true;
      const id = state.nextId++;
      state.inflight.set(id, key);
      if (state.worker) state.worker.postMessage({id, data});
      else shrinkCoverHere(data).then(blob => finishCoverJob({id, blob}), error => finishCoverJob({id, error: String(error)}));
      return;
    }
  }
  async function shrinkCoverHere(data) {
    const image = new Image();
    image.decoding = 'async';
    const source = data instanceof Blob ? URL.createObjectURL(data) : data;
    image.src = source;
    try { await image.decode(); } finally { if (source !== data) setTimeout(() => URL.revokeObjectURL(source), 0); }
    const scale = Math.min(1, 440 / image.naturalWidth, 660 / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = '';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
    if (!blob) throw new Error('miniature impossible');
    return blob;
  }
  function finishCoverJob({id, blob, error}) {
    const state = coverStore();
    const key = state.inflight.get(id);
    state.inflight.delete(id);
    state.busy = false;
    if (key) {
      const data = state.jobs.get(key);
      state.jobs.delete(key);
      if (blob && !error) {
        state.ready.set(key, URL.createObjectURL(blob));
        state.cache?.put(new URL(`couvertures-miniatures/${key}`, location.href), new Response(blob, {headers: {'Content-Type': blob.type}})).catch(() => {});
      } else if (data) state.ready.set(key, data instanceof Blob ? URL.createObjectURL(data) : data);
      showCover(key);
    }
    setTimeout(pumpCoverQueue, 30);
  }
  // Préparer en avance les couvertures de toute la bibliothèque, après celles affichées à l'écran.
  function warmCoverThumbs() {
    for (const book of books) {
      const data = book.coverData;
      const stored = typeof data === 'string' && data.startsWith('blob:') ? globalThis.ElpCovers?.keyOf(data) : null;
      if (stored) queueCover('f-' + coverKey(stored), globalThis.ElpCovers.blobOf(data));
      else if (typeof data === 'string' && data.startsWith('data:image/') && data.length >= 20000) queueCover(coverKey(data), data);
    }
  }

  // Couvertures d'attente en Découverte. Les distributeurs envoient parfois une image « Image non disponible »
  // (fond blanc, petit cadre gris au milieu) tant que l'éditeur n'a pas fourni la couverture. L'app la reconnaît,
  // met la couverture de l'édition originale (Apple Books, boutique américaine) avec une pastille « VO », et sinon
  // dessine sa propre couverture. Une image d'attente est revue chaque jour : la vraie couverture reprend sa place.
  // Sagas lues jusqu'au bout : Hardcover dit si la série est finie et combien elle a de tomes (gardé 7 jours sur l'appareil).
  const sagaChecks = (() => {
    const key = 'elp-sagas-finies';
    const read = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
    const idOf = saga => `${saga.name}|${saga.author}`.toLocaleLowerCase('fr');
    const tried = new Set();
    let pending = false;
    // settled (facultatif) : appelé quand la réponse de Hardcover est rangée (pour « Mon année de lecture »)
    return (sagas, changed, settled) => {
      const memory = read(), now = Date.now(), known = new Map(), missing = [];
      for (const saga of sagas) {
        const hit = memory[idOf(saga)];
        if (hit && now - hit.at < (hit.found ? 7 : 2) * 864e5) known.set(saga.name, hit);
        else if (!tried.has(idOf(saga))) missing.push(saga);
      }
      if (!missing.length || pending || navigator.onLine === false) return known;
      pending = true;
      const asked = missing.slice(0, 12);
      for (const saga of asked) tried.add(idOf(saga));
      compteLecture.db.functions.invoke('sagas', {body: {sagas: asked}}).then(({data, error}) => {
        if (error || !Array.isArray(data?.sagas)) return;
        const store = read();
        let finished = false;
        for (const saga of asked) {
          const item = data.sagas.find(entry => entry?.name === saga.name);
          if (!item) continue;
          store[idOf(saga)] = {found: Boolean(item.found), completed: Boolean(item.completed), count: Number(item.count) || 0, at: Date.now()};
          if (item.completed) finished = true;
        }
        try { localStorage.setItem(key, JSON.stringify(store)); } catch {}
        if (finished) changed?.();
      }).catch(() => {}).finally(() => { pending = false; settled?.(); });
      return known;
    };
  })();
  const coverWaits = (() => {
    const STORE = 'elp-couvertures-attente';
    const DAY = 864e5;
    // Images d'attente de 7switch (immatériel), les mêmes pour tous les livres ; ce site ne laisse pas lire ses pixels.
    const knownWaits = /\/(?:de76e82e190d2227335822e0be377c65b82329cad4d95d6855ba2189e898|da63b17ebd6f28aac4bb714c64df593ecb797b53d6c4b15529ed9dbc7026)\.jpe?g$/i;
    const readable = url => /^https:\/\/is\d+(?:-ssl)?\.mzstatic\.com\/image\//.test(url);
    const plain = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const searches = new Map();
    let memo;
    function memory() {
      if (!memo) {
        try { memo = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { memo = {}; }
        if (!memo.images || typeof memo.images !== 'object') memo.images = {};
        if (!memo.vo || typeof memo.vo !== 'object') memo.vo = {};
      }
      return memo;
    }
    function keep() {
      const now = Date.now();
      for (const part of [memo.images, memo.vo]) for (const [name, entry] of Object.entries(part)) if (!(now - entry?.[1] < 30 * DAY)) delete part[name];
      try { localStorage.setItem(STORE, JSON.stringify(memo)); } catch {}
    }
    function verdict(url) {
      if (knownWaits.test(url)) return true;
      const [waiting, at] = memory().images[url] || [];
      return Date.now() - at < (waiting ? DAY : 30 * DAY) ? Boolean(waiting) : undefined;
    }
    function remember(url, waiting) {
      memory().images[url] = [waiting ? 1 : 0, Date.now()];
      keep();
    }
    // Réduite à 24 × 36 points, une image d'attente est blanche à plus de 85 %, sans aucune couleur,
    // et ses quelques points gris restent dans le cadre du milieu.
    function looksWaiting(image) {
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 36;
      const context = canvas.getContext('2d', {willReadFrequently: true});
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, 24, 36);
      const data = context.getImageData(0, 0, 24, 36).data;
      let white = 0, outside = 0;
      for (let index = 0; index < data.length; index += 4) {
        const high = Math.max(data[index], data[index + 1], data[index + 2]);
        const low = Math.min(data[index], data[index + 1], data[index + 2]);
        if (low >= 232) { white++; continue; }
        if (high - low > 24) return false;
        const x = (index / 4) % 24 + .5, y = Math.floor(index / 96) + .5;
        if (x < 4.8 || x > 19.2 || y < 10.8 || y > 25.2) outside++;
      }
      return white >= 735 && outside <= 8;
    }
    async function checkUrl(url) {
      const known = verdict(url);
      if (known !== undefined || !readable(url)) return Boolean(known);
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
      image.src = url.replace(/\/\d+x\d+[^/]*\.(jpe?g|png)$/i, '/100x100bb.$1');
      await image.decode();
      const waiting = looksWaiting(image);
      remember(url, waiting);
      return waiting;
    }
    // La même œuvre dans la boutique américaine : même titre, même autrice, couverture qui n'est pas une attente.
    function original(book) {
      const id = plain(book.title) + '|' + plain(book.author);
      const [found, at] = memory().vo[id] || [];
      if (Date.now() - at < (found ? 7 : 2) * DAY) return Promise.resolve(found);
      if (searches.has(id)) return searches.get(id);
      const search = (async () => {
        const title = plain(book.title), surname = plain(book.author).split(' ').pop();
        if (!title || !surname) return '';
        const params = new URLSearchParams({term: book.title + ' ' + book.author, country: 'us', media: 'ebook', entity: 'ebook', limit: '10'});
        const response = await fetch('https://itunes.apple.com/search?' + params, {credentials: 'omit', referrerPolicy: 'no-referrer'});
        if (!response.ok) throw new Error('Apple Books ' + response.status);
        const rows = (await response.json())?.results;
        let url = '';
        for (const row of Array.isArray(rows) ? rows : []) {
          const candidate = BookMetadata.coverUrl(row?.artworkUrl100);
          const name = plain(String(row?.trackName || '').replace(/\s*[(:].*$/, ''));
          if (row?.kind !== 'ebook' || name !== title || !plain(row.artistName).includes(surname) || !candidate) continue;
          if (await checkUrl(candidate).catch(() => true)) continue;
          url = candidate;
          break;
        }
        memory().vo[id] = [url, Date.now()];
        keep();
        return url;
      })().catch(() => '').finally(() => searches.delete(id));
      searches.set(id, search);
      return search;
    }
    function cached(book) {
      const [found, at] = memory().vo[plain(book.title) + '|' + plain(book.author)] || [];
      return Date.now() - at < (found ? 7 : 2) * DAY ? found : undefined;
    }
    function homemade(book) {
      const cover = el('span', 'elp-cover elp-couv-maison');
      cover.setAttribute('aria-hidden', 'true');
      cover.append(el('span', 'elp-couv-etoile', '✦'), el('span', 'elp-couv-titre', book.title || ''));
      const volume = sagaName(book) ? volumeLabel(book) : '';
      if (volume) cover.append(el('span', 'elp-couv-tome', volume));
      if (book.author) cover.append(el('span', 'elp-couv-autrice', book.author));
      return cover;
    }
    function translated(url, mark) {
      if (!mark) {
        const image = el('img', 'elp-cover');
        image.alt = '';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        image.src = url;
        return image;
      }
      const cover = el('span', 'elp-cover elp-couv-vo');
      const image = el('img');
      image.alt = '';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.src = url;
      const pill = el('b', '', 'VO');
      pill.setAttribute('aria-hidden', 'true');
      cover.append(image, pill);
      return cover;
    }
    const replacement = (book, url, mark) => url ? translated(url, mark) : homemade(book);
    function swap(node, book, mark) {
      void original(book).then(url => node.parentNode && node.replaceWith(replacement(book, url, mark)));
    }
    // Renvoie tout de suite la couverture à montrer quand la réponse est déjà connue ; sinon prépare l'image
    // (cachée le temps de la vérifier) et renvoie null.
    function prepare(img, book, mark = true) {
      const url = typeof book.coverData === 'string' && /^https:\/\//.test(book.coverData) ? book.coverData : '';
      if (!url) return null;
      const known = verdict(url);
      if (known === false) return null;
      if (known === true) {
        const found = cached(book);
        if (found !== undefined) return replacement(book, found, mark);
        const slot = el('span', 'elp-cover');
        swap(slot, book, mark);
        return slot;
      }
      if (!readable(url)) return null;
      img.crossOrigin = 'anonymous';
      img.classList.add('elp-couv-lue', 'elp-couv-verif');
      img.addEventListener('load', () => {
        let waiting = false;
        try { waiting = looksWaiting(img); remember(url, waiting); } catch {}
        if (waiting) swap(img, book, mark);
        else img.classList.remove('elp-couv-verif');
      }, {once: true});
      img.addEventListener('error', () => {
        // Si le site refuse la lecture de l'image, elle s'affiche telle quelle.
        img.classList.remove('elp-couv-verif');
        if (img.crossOrigin) { img.removeAttribute('crossorigin'); img.src = url; }
      }, {once: true});
      return null;
    }
    // Accueil : même règle, sans pastille VO (le bas de la couverture porte déjà le bandeau « Sort le… »).
    function home(book, image) {
      const target = {...book, coverData: image || ''};
      if (!target.coverData) return homemade(target);
      const img = el('img', 'elp-cover');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      const shown = prepare(img, target, false);
      if (shown) return shown;
      if (!img.classList.contains('elp-couv-verif'))
        img.addEventListener('error', () => img.replaceWith(Object.assign(el('span', 'elp-cover elp-cover-placeholder'), {textContent: ''})));
      setCover(img, target.coverData);
      return img;
    }
    return {prepare, homemade, home};
  })();

  function catalogueCover(book) {
    const discovery = scope === 'decouverte' || Boolean(book.discoverySource);
    if (book.coverData) {
      const cover = el('img', 'elp-cover');
      cover.alt = '';
      cover.loading = 'lazy';
      cover.decoding = 'async';
      const shown = discovery ? coverWaits.prepare(cover, book) : null;
      if (shown) return shown;
      setCover(cover, book.coverData);
      return cover;
    }
    if (discovery) return coverWaits.homemade(book);
    const cover = el('span', 'elp-cover elp-cover-placeholder');
    cover.setAttribute('aria-hidden', 'true');
    cover.append(icon('book-open'));
    return cover;
  }

  const bookmark = el('section','search-bookmark');
  bookmark.hidden = true;
  bookmark.setAttribute('aria-label','Actions du livre');
  root.append(bookmark);
  let bookmarkId, statusView = false;
  function anchorBook() {
    return bookmarkId && document.getElementById('library-book-' + bookmarkId);
  }
  function dismissBookmark(focus = false) {
    if (focus) anchorBook()?.focus({preventScroll:true});
    bookmark.hidden = true;
    root.querySelector('[data-bookmark-open]')?.removeAttribute('data-bookmark-open');
    root.querySelector('[data-bookmark-owner]')?.removeAttribute('data-bookmark-owner');
    bookmarkId = null;
  }
  function placeBookmark() {
    if (bookmark.hidden) return;
    const anchor = anchorBook();
    if (!anchor?.getClientRects().length) return dismissBookmark();
    anchor.closest('.elp-mosaic')?.setAttribute('data-bookmark-open','');
    anchor.closest('.elp-tile')?.setAttribute('data-bookmark-owner','');
    const rect = (anchor.querySelector('img,.elp-cover') || anchor).getBoundingClientRect();
    const vv = window.visualViewport;
    const left = vv?.offsetLeft || 0, top = vv?.offsetTop || 0;
    const right = left + (vv?.width || innerWidth), bottom = top + (vv?.height || innerHeight);
    if (rect.bottom <= top || rect.top >= bottom) return dismissBookmark();
    const width = bookmark.offsetWidth, height = bookmark.offsetHeight;
    const x = right - rect.right >= rect.left - left ? rect.right - width * .25 : rect.left - width * .75;
    const menuX = Math.max(left + 5, Math.min(right - width - 5, x));
    const cornerX = right - rect.right >= rect.left - left ? rect.right - 9 : rect.left + 9;
    bookmark.style.setProperty('--pin-x',Math.max(12,Math.min(width-12,cornerX-menuX))+'px');
    bookmark.style.left = menuX + 'px';
    const menuY = Math.max(top + 6, Math.min(bottom - height - 6, rect.bottom - height * .28));
    const bottomPin = rect.bottom > menuY + height;
    bookmark.toggleAttribute('data-pin-bottom',bottomPin);
    bookmark.style.setProperty('--pin-y',bottomPin?'100%':'0%');
    bookmark.style.top = menuY + 'px';
  }
  function showBookmark(book, choosing = false, takeFocus = true) {
    const opening = bookmark.hidden || bookmarkId !== book.id;
    if (opening) dismissBookmark();
    bookmarkId = book.id;
    statusView = choosing;
    bookmark.replaceChildren();
    bookmark.hidden = false;
    const status = book.status || 'À lire';
    const label = value => value === 'Terminé' ? 'Lu' : value;
    if (choosing) {
      const heading = el('div','bookmark-status');
      const back = button('', 'bookmark-back', () => showBookmark(book));
      back.setAttribute('aria-label','Revenir aux actions'); back.append(icon('chevron-left'));
      heading.append(back, el('span','', 'Statut actuel · ' + label(status)));
      bookmark.append(heading);
      for (const next of ['À lire','En cours','Terminé']) {
        if (status === 'Terminé' && next === 'À lire') continue;
        const pick = button(label(next),'bookmark-choice', async () => {
          if (next === status) return;
          for (const item of bookmark.querySelectorAll('button')) item.disabled = true;
          try {
            const updated = await storage.patchBook(book.id,readingStatusChange(book,next));
            Object.assign(book,updated);
            if (next === 'Terminé') {
              renderAnnualGoal(new Date());
              const anchor = anchorBook(); dismissBookmark();
              openSecondary('add', book, anchor, {fromLibrary: true, finishing: true});
              return;
            }
            if (bookmarkId === book.id && statusView) showBookmark(book,true);
            renderAnnualGoal(new Date());
            announce(book.title + ' · ' + label(next));
          } catch {
            if (bookmarkId === book.id && statusView) showBookmark(book,true);
            showStorageError();
          }
        });
        pick.setAttribute('aria-pressed',String(status === next)); bookmark.append(pick);
      }
    } else {
      bookmark.append(el('p','bookmark-title',book.title));
      const fiche = button('Voir la fiche','bookmark-action',() => {
        const anchor = anchorBook(); dismissBookmark();
        openSecondary('book',book,anchor,{fromLibrary:true});
      });
      const change = button('Changer le statut','bookmark-action',() => showBookmark(book,true));
      fiche.prepend(icon('file-text')); change.prepend(icon('check'));
      bookmark.append(fiche,change);
    }
    refreshIcons(); placeBookmark();
    if (opening && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      bookmark.getAnimations().forEach(animation => animation.cancel());
      bookmark.animate([{transform:'scale(.83,.69)',opacity:.25},{transform:'scale(1)',opacity:1}],
        {duration:480,easing:'cubic-bezier(.2,.7,.2,1)'});
    }
    if (takeFocus) (bookmark.querySelector('[aria-pressed="true"]') || bookmark.querySelector('button'))?.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown', event => {
    if (!bookmark.hidden && !bookmark.contains(event.target)) dismissBookmark();
  },true);
  document.addEventListener('keydown', event => {
    if (!bookmark.hidden && event.key === 'Escape') {event.preventDefault();dismissBookmark(true);}
  });
  document.addEventListener('scroll',placeBookmark,true);
  window.addEventListener('resize',placeBookmark);
  window.visualViewport?.addEventListener('resize',placeBookmark);
  window.visualViewport?.addEventListener('scroll',placeBookmark);

  function bindBookGesture(control, getBook) {
    const open = read => {
      const book = getBook();
      if (!read && inLibraryCatalogue() && control.closest('[data-library-search-results]')) {
        return showBookmark(book);
      }
      if (book) openSecondary('book', book, control, {read, fromLibrary: true});
    };
    bindPressGesture(control, open);
  }

  function bindPressGesture(control, open, {cover = true} = {}) {
    let press;
    let suppressClick = false;
    const cancel = () => {
      clearTimeout(press?.timer);
      press = undefined;
    };
    if (cover) control.setAttribute('data-book-gesture', '');
    control.setAttribute('aria-keyshortcuts', 'Shift+Enter');
    control.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || control.disabled) return;
      cancel();
      suppressClick = false;
      press = {id: event.pointerId, x: event.clientX, y: event.clientY};
      press.timer = setTimeout(() => {
        cancel();
        if (!control.isConnected || control.closest('[hidden], [inert]')) return;
        suppressClick = true;
        open(false);
      }, 550);
    });
    control.addEventListener('pointermove', event => {
      if (press?.id !== event.pointerId || Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 10) return;
      suppressClick = true;
      cancel();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
      control.addEventListener(type, cancel);
    }
    control.addEventListener('touchend', event => {
      if (suppressClick && event.cancelable && control.closest('[data-acc-track]')) event.preventDefault();
    }, {passive: false});
    control.addEventListener('contextmenu', event => {
      if (event.pointerType === 'touch' || suppressClick || press) event.preventDefault();
    });
    control.addEventListener('click', event => {
      if (suppressClick && event.detail > 0) return;
      open(true);
    });
    control.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || !event.shiftKey) return;
      event.preventDefault();
      if (!event.repeat) open(false);
    });
  }

  function catalogueBookLink(book, style, label) {
    const link = el('button', `${style} cursor-interaction`);
    link.type = 'button';
    link.dataset.book = book.id;
    link.id = `catalogue-book-${book.id}`;
    link.setAttribute('aria-label', label);
    bindBookGesture(link, () => book);
    return link;
  }

  // Plusieurs tomes au même titre côte à côte (recherche, suppression) : leur numéro les distingue.
  function sameTitles(list) {
    const seen = new Map();
    for (const book of list) seen.set(key(book.title || ''), (seen.get(key(book.title || '')) || 0) + 1);
    return book => seen.get(key(book.title || '')) > 1;
  }

  // sagaLine : « Unfair · Tome 1 » sur une seule ligne, pour les livres audio montrés un par un.
  function catalogueBookTile(book, {showSaga = true, showVolume = false, linkId, volumeOnly = false, action, pickable = false, sagaLine: oneLine = false} = {}) {
    const tile = el('li', 'elp-tile');
    tile.dataset.tileKey = `book:${book.id}`;
    // Le livre d'origine d'un spin-off, montré seul, garde sa tuile de livre unique.
    const ownSaga = !volumeOnly && showSaga && !isSagaOrigin(book) ? sagaGroup(book) : '';
    const volume = volumeOnly || showVolume || ownSaga ? volumeLabel(book) : '';
    const saga = [ownSaga, volume].filter(Boolean).join(' • ');
    // Quand le titre est le nom de la saga (« Starside »), le nom n'est pas écrit deux fois : « Tome 1 » suffit.
    const plain = value => key(String(value || '')).replace(/[^\p{L}\p{N}]/gu, '');
    const shownSaga = ownSaga && plain(ownSaga) !== plain(book.title) ? ownSaga : '';
    const copy = el('span', 'elp-book-copy');
    if (saga) {
      // Le nom de la saga sur une ligne, le tome dessous : « Tome » ne se sépare jamais de son numéro.
      const meta = el('span', 'elp-book-meta');
      if (oneLine && shownSaga && volume) meta.append(el('span', 'elp-book-volume', `${shownSaga} · ${volume.replace(/ /g, '\u00a0')}`));
      else {
        if (shownSaga) meta.append(el('span', 'elp-book-saga', shownSaga));
        if (volume) meta.append(el('span', 'elp-book-volume', volume));
      }
      copy.append(meta);
    }
    if (action && book.readingOrderNote) copy.append(el('span', 'elp-book-meta', book.readingOrderNote));
    // Webtoon (rangé avec les mangas, choix de la lectrice du 18 déc.) : son sceau et le chapitre où elle en est.
    if ((book.genres || []).some(genre => key(genre) === 'webtoon')) {
      const chapter = Number(book.chapter) || 0, chapters = Number(book.chapters) || 0;
      const where = book.status === 'En cours' && chapter ? `ch. ${chapter}${chapters ? ' / ' + chapters : ''}` : chapters ? `${chapters} chapitres` : '';
      copy.append(el('span', 'elp-book-meta elp-webtoon-meta', ['Webtoon', where.replace(/ /g, '\u00a0')].filter(Boolean).join(' · ')));
    }
    copy.append(el('span', 'elp-title', book.title));
    if (book.author) copy.append(el('span', 'elp-book-author', book.author));
    // Statut sur la couverture : ✓ pour un livre lu, anneau de progression pour un livre en cours
    // (pas dans « Mes livres lus », où tous les livres sont lus).
    const progress = Math.max(0, Math.min(100, Math.round(Number(book.progress) || 0)));
    const status = book.status === 'Terminé' && scope !== 'finished' ? 'done' : book.status === 'En cours' ? 'reading' : '';
    const statusLabel = status === 'done' ? 'lu' : status === 'reading' ? `en cours, ${progress} %` : '';
    const label = [saga, book.title, book.author, statusLabel].filter(Boolean).join(', ');
    // Pendant le rangement, toucher la couverture coche le livre : il ne s'ouvre pas dans la liseuse.
    const link = action ? button('', 'elp-book-main', () => action(link))
      : pickable ? button('', 'elp-book-main', () => toggleArranged(book, link))
      : catalogueBookLink(book, 'elp-book-main', label);
    if (action) link.setAttribute('aria-label', label);
    if (pickable && !action) {
      link.setAttribute('aria-label', label);
      link.setAttribute('aria-pressed', String(arranged.has(book.id)));
      link.dataset.arrangeBook = book.id;
    }
    link.append(catalogueCover(book), copy);
    if (pickable) {
      const check = el('span', 'library-arrange-check');
      check.setAttribute('aria-hidden', 'true');
      check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
      link.append(check);
    } else if (status) {
      const badge = readBadge();
      badge.className = `elp-status-badge is-${status}`;
      if (status === 'reading') badge.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="3"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(50.27 * Math.max(progress, 4) / 100).toFixed(1)} 99" transform="rotate(-90 12 12)"/></svg>`;
      link.append(badge);
    }
    // Un livre qui s'écoute : le petit casque, en bas à droite de la couverture (choix de la lectrice, 1er janvier 2027).
    if (globalThis.ElpEcouteAilleurs && globalThis.ElpEcoutes.hasAudio(book)) {
      const casque = el('span', 'ec-badge');
      casque.setAttribute('role', 'img');
      casque.setAttribute('aria-label', 'Livre audio');
      casque.innerHTML = globalThis.ElpEcouteAilleurs.CASQUE;
      link.append(casque);
    }
    if (linkId) link.id = linkId;
    tile.append(link);
    return tile;
  }

  // La coche « lu », la même sur un livre et sur une saga.
  function readBadge() {
    const badge = el('span', 'elp-status-badge is-done');
    badge.setAttribute('aria-hidden', 'true');
    badge.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    return badge;
  }

  function catalogueTilePositions(output = catalogueOutput) {
    return new Map(all('.elp-mosaic > [data-tile-key]', output)
      .map(tile => [tile.dataset.tileKey, tile.getBoundingClientRect()]));
  }

  function animateCatalogue(before, sagaId, output = catalogueOutput) {
    const motion = {duration: 360, easing: 'cubic-bezier(.2,.7,.3,1)'};
    for (const tile of all('.elp-mosaic > [data-tile-key]', output)) {
      const key = tile.dataset.tileKey;
      const from = before.get(key);
      if (!from || key === sagaId) continue;
      const to = tile.getBoundingClientRect();
      const x = from.left - to.left;
      const y = from.top - to.top;
      if (x || y) tile.animate([{transform: `translate(${x}px, ${y}px)`}, {transform: 'none'}], motion);
    }
  }

  function catalogueSaga(volumes, first, expandedSagas,
      {output = catalogueOutput, render = renderCatalogue, tile: makeTile = catalogueBookTile} = {}) {
    const id = sagaKey(first);
    const expanded = expandedSagas.get(id) ?? false;
    // Dans Ma bibliothèque, la saga ouverte est encadrée avec son nom (choix de la lectrice, 28 déc.) ; Découverte garde son bouton.
    const framed = output === catalogueOutput;
    const toggle = button('', !expanded ? 'elp-book-main' : framed ? 'elp-saga-shut' : 'elp-saga-close', () => {
      // Une série de manga a sa propre fiche : la carte l'ouvre au lieu de déplier les tomes.
      const mangaEntry = !expanded && globalThis.ElpMangaSerie?.seriesEntry(volumes, books);
      if (mangaEntry) {
        openSecondary('book', mangaEntry, toggle, {fromLibrary: true});
        return;
      }
      // Safari (sans ancrage du défilement) remonte tout en haut quand la mosaïque est redessinée : on garde la même zone.
      const scroller = document.scrollingElement || document.documentElement;
      const top = scroller.scrollTop;
      const before = !sectionMotion.matches && typeof toggle.animate === 'function' ? catalogueTilePositions(output) : null;
      expandedSagas.set(id, !expanded);
      render();
      const next = all('[data-saga-folder]', output).find(item => item.dataset.sagaFolder === id);
      if (before) {
        animateCatalogue(before, id, output);
        if (!expanded) {
          const opened = all('[data-saga-volume]', output).filter(item => item.dataset.sagaVolume === id);
          for (const [index, volume] of opened.entries()) {
            volume.animate([{transform: 'translateY(17px)', opacity: 0}, {transform: 'none', opacity: 1}],
              {duration: 320, delay: Math.min(index, 8) * 110, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards'});
          }
        }
      }
      next?.focus({preventScroll: true});
      if (scroller.scrollTop !== top) scroller.scrollTop = top;
      if (expanded) next?.scrollIntoView({block: 'nearest'});
      else if (framed) next?.closest('.elp-saga-frame')?.scrollIntoView({block: 'nearest', behavior: sectionMotion.matches ? 'instant' : 'smooth'});
    });
    toggle.dataset.sagaFolder = id;
    toggle.setAttribute('aria-label', expanded
      ? `Fermer la saga ${sagaGroup(first)}`
      : `Déplier ${sagaGroup(first)}, ${volumes.length} ${(volumes.every(isTome) ? (volumes.length === 1 ? 'tome' : 'tomes') : (volumes.length === 1 ? 'livre' : 'livres'))}`);
    toggle.setAttribute('aria-expanded', String(expanded));
    if (!expanded && globalThis.ElpMangaSerie?.seriesEntry(volumes, books)) {
      toggle.setAttribute('aria-label', `Ouvrir la série ${first.saga}, ${volumes.length} ${volumes.length === 1 ? 'tome' : 'tomes'}`);
      toggle.removeAttribute('aria-expanded');
    }
    if (expanded) {
      const tiles = volumes.map(book => {
        const volume = makeTile(book, {showSaga: false, volumeOnly: true});
        volume.dataset.sagaVolume = id;
        return volume;
      });
      toggle.setAttribute('aria-controls', tiles.map(tile => tile.firstElementChild.id).join(' '));
      const count = `${volumes.length} ${(volumes.every(isTome) ? (volumes.length === 1 ? 'tome' : 'tomes') : (volumes.length === 1 ? 'livre' : 'livres'))}`;
      if (framed) {
        const frame = el('li', 'elp-saga-frame'), heading = el('div', 'elp-saga-heading'), inside = el('ul', 'elp-mosaic');
        frame.dataset.tileKey = id;
        inside.setAttribute('aria-label', sagaGroup(first));
        toggle.textContent = 'Fermer';
        heading.append(el('span', '', `${sagaGroup(first)} · ${count.replace(' ', '\u00a0')}`), toggle);
        inside.append(...tiles);
        frame.append(heading, inside);
        return [frame];
      }
      toggle.append(el('span', '', count), icon('minus'));
      tiles[0].append(toggle);
      return tiles;
    }

    const tile = el('li', 'elp-tile');
    tile.dataset.tileKey = id;
    const art = el('span', 'elp-saga-art');
    art.setAttribute('aria-hidden', 'true');
    const miniatures = el('span', 'elp-saga-miniatures');
    // Un visuel par état (choix de la lectrice, 28 déc.) : rien, « Encore 1 tome », une place vide, ou la coche des livres lus.
    const state = sagaState(first, volumes);
    const gaps = state.missing.slice(0, Math.max(1, 6 - volumes.length));
    const cells = volumes.slice(0, 6 - gaps.length).map(book => ({order: volumeNumber(book), node: catalogueCover(book)}));
    for (const number of gaps) cells.push({order: volumes.length + gaps.length > 6 ? Infinity : number, node: el('span', 'elp-cover elp-saga-gap', String(number))});
    if (gaps.length) cells.sort((a, b) => a.order === b.order ? 0 : a.order - b.order);
    miniatures.classList.toggle('is-dense', cells.length > 4);
    miniatures.append(...cells.map(cell => cell.node));
    art.append(miniatures, el('span', 'elp-saga-total', String(volumes.length)));
    const copy = el('span', 'elp-book-copy');
    copy.append(el('span', 'elp-title', sagaGroup(first)));
    if (first.author) copy.append(el('span', 'elp-book-author', first.author));
    if (state.left) copy.append(el('span', 'elp-saga-progress', state.left));
    toggle.append(art, copy);
    // Comme pour un livre lu : pas de coche dans « Mes livres lus », où tout est lu.
    if (state.done && scope !== 'finished') toggle.append(readBadge());
    if (state.label) toggle.setAttribute('aria-label', `${toggle.getAttribute('aria-label')}, ${state.label}`);
    tile.append(toggle);
    return [tile];
  }

  // Où elle en est dans une saga : ce qu'il reste à lire, les tomes parus qu'elle n'a pas, ou tout lu.
  // Les parutions trouvées, rangées par saga : relues au plus toutes les deux secondes, pas une fois par paquet de cartes.
  let sagaReleases = {at: -Infinity, size: 0, map: new Map()};
  function releasesBySaga() {
    const now = performance.now();
    if (now - sagaReleases.at < 2000 && sagaReleases.size === books.length) return sagaReleases.map;
    const map = new Map();
    for (const found of releaseWatch.discoveries()) if (found.saga) map.set(key(found.saga), [...map.get(key(found.saga)) ?? [], found]);
    sagaReleases = {at: now, size: books.length, map};
    return map;
  }
  function sagaState(first, volumes) {
    const id = sagaKey(first), saga = sagaGroup(first);
    const inSaga = books.filter(book => sagaKey(book) === id && !isScanChapter(book));
    const owned = inSaga.length ? inSaga : volumes;
    const isRead = book => book.status === 'Terminé' || isReread(book);
    const read = owned.filter(isRead).length;
    const place = book => Number(String(book.volume ?? '').replace(',', '.') || NaN);
    const started = owned.some(book => isRead(book) || book.status === 'En cours');
    if (!started) return {missing: [], done: false, left: '', label: ''};
    const has = new Set(owned.map(place));
    // Tomes numérotés jusqu'au dernier paru ; une sortie annoncée ne compte pas encore.
    const known = [...has, ...(releasesBySaga().get(key(saga)) ?? []).map(place)];
    // Série de manga ajoutée « Sans fichier » (choix T2, 18 déc.) : les tomes parus comptent, même ceux qu'elle n'a pas.
    const published = isMangaBook(first) ? Number(globalThis.ElpSharedPreferences?.get('mangaSeries')?.[mangaNorm(first.saga)]?.tomes) || 0 : 0;
    const last = Math.max(0, published, ...known.filter(n => Number.isInteger(n) && n >= 1));
    // Un livre sans numéro prend d'abord la place d'un tome qui manque (le tome 1, quand seul le tome 2 est numéroté), sauf un spin-off.
    const missing = Array.from({length: last}, (_, index) => index + 1)
      .filter(n => !has.has(n) && !releaseWatch.awaited(saga, n)).slice(owned.filter(book => Number.isNaN(place(book)) && book.sagaRelation !== 'spin').length);
    const left = owned.length - read + missing.length;
    if (read < owned.length) {
      const text = `Encore ${left} ${owned.every(isTome) ? 'tome' : 'livre'}${left > 1 ? 's' : ''}`;
      return {missing: [], done: false, left: text, label: text.toLowerCase()};
    }
    if (missing.length) return {missing, done: false, left: '', label: missing.length > 1 ? `il manque les tomes ${missing.join(', ')}` : `il manque le tome ${missing[0]}`};
    return {missing: [], done: true, left: '', label: 'tout lu'};
  }

  function sortedCatalogueEntries(matching, sortBy, groupSagas = true, catalogueBooks = books) {
    const firstInSaga = groupSagas ? new Map(sagaGroups(catalogueBooks.filter(book => sagaGroup(book)))
      .map(([first]) => [sagaKey(first), first])) : null;
    const groups = groupSagas ? sagaGroups(matching) : matching.map(book => [book]);
    const entries = groups.map(volumes => {
      const [book] = volumes;
      const first = sagaGroup(book) ? firstInSaga?.get(sagaKey(book)) ?? book : book;
      return {first, volumes, title: groupSagas ? sagaGroup(first) || first.title : book.title};
    });
    // Un livre écrit à deux se range à la première autrice ; un nom écrit de deux façons prend la plus fréquente.
    const spelled = new Map();
    if (sortBy === 'author') for (const {author} of books) {
      if (!author) continue;
      const forms = spelled.get(person(author)) ?? spelled.set(person(author), new Map()).get(person(author));
      forms.set(author, (forms.get(author) ?? 0) + 1);
    }
    const written = author => author ? [...spelled.get(person(author)) ?? [[author, 1]]].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]))[0][0] : '';
    const surname = author => {
      const name = author.trim().split(/\s+(?:et|and|&)\s+|\s*[&;/]\s*/i)[0];
      return name.includes(',') ? name.split(',')[0] : name.split(/\s+/).at(-1);
    };
    const signed = sortBy === 'author' && new Map(entries.map(entry => {
      const name = written(entry.first.author);
      return [entry, [surname(name), name]];
    }));
    if (signed || sortBy === 'title') for (const entry of entries) entry.letter = letterOf(signed ? signed.get(entry)[0] : filed(entry.title));
    // Tris ajoutés le 28 décembre (note, pages, côté sombre, sagas commencées…) : un rang par livre ou saga.
    const rank = libraryPanels?.rank(sortBy);
    const ranks = rank && new Map(entries.map(entry => [entry, rank(entry)]));
    return entries.sort((a, b) => {
      if (ranks && ranks.get(a) !== ranks.get(b)) return ranks.get(a) < ranks.get(b) ? -1 : 1;
      if (sortBy === 'added' || sortBy === 'release') {
        const date = book => sortBy === 'added' ? Number(book.addedAt ?? book.updatedAt ?? 0) :
          Date.parse(book.publicationDate || book.publishedDate || book.releaseDate || book.release_date || '') || 0;
        // Une saga prend la date de son tome affiché le plus récent.
        const latest = entry => Math.max(...entry.volumes.map(date));
        const difference = latest(b) - latest(a);
        if (difference) return difference;
      }
      if (sortBy === 'read') {
        // Date de lecture : la plus récente d'abord ; une saga prend la date de son dernier tome lu.
        const latest = entry => Math.max(0, ...entry.volumes.map(book => book.status === 'Terminé' ? Number(accFinishedAt(book)) || 0 : 0));
        const difference = latest(b) - latest(a);
        if (difference) return difference;
      }
      if (sortBy === 'priority') {
        // Une saga prend la priorité la plus forte de ses tomes pas encore lus.
        const rank = book => options.priority.indexOf(book.readingPriority);
        const highest = ({volumes}) => {
          const unread = volumes.filter(book => book.status !== 'Terminé');
          return Math.max(...(unread.length ? unread : volumes).map(rank));
        };
        const difference = highest(b) - highest(a);
        if (difference) return difference;
      }
      if (sortBy === 'author') {
        const authorOrder = collator.compare(signed.get(a)[0], signed.get(b)[0]) || collator.compare(signed.get(a)[1], signed.get(b)[1]);
        if (authorOrder) return authorOrder;
      }
      return byTitle(a.title, b.title);
    });
  }

  const libraryPlaceName = (tab, kind) => tab === 'pile' ? (kind === libraryKind ? 'dans ta pile à lire' : `dans ta pile de ${kind}`)
    : tab === 'finished' ? `dans tes ${kind} lus` : `dans tous tes ${kind}`;
  // Rien d'exact : les livres au nom le plus proche de ce qu'elle a écrit.
  function nearestBooks(list) {
    const finder = globalThis.ElpLibraryFinder;
    return finder ? finder.nearest(search.value, list.map(book => ({book, names: [book.title, sagaGroup(book) || book.saga, book.author]})), key) : null;
  }
  function correctSearch(label) {
    search.value = label;
    renderContent();
  }
  function searchElsewhere() {
    const other = libraryKind === 'mangas' ? 'romans' : 'mangas';
    const places = [...(currentFolder() ? [[scope, libraryKind]] : []),
      ...['pile', 'finished', 'all'].filter(tab => tab !== scope).map(tab => [tab, libraryKind]),
      [scope, other], ['all', other]];
    const look = (found, near = '') => {
      for (const [tab, kind] of places) {
        const count = found.filter(book => isMangaBook(book) === (kind === 'mangas') && libraryLists[tab].includes(book)).length;
        if (count) return {tab, kind, count, near};
      }
      return null;
    };
    const exact = look(filterBooks(true, activeFilters(), false));
    if (exact) return exact;
    const near = nearestBooks(filterBooks(false, activeFilters(), false));
    return near?.label ? look(near.books, near.label) : null;
  }
  function showElsewhere(tab, kind, near = '') {
    if (near) search.value = near;
    libraryKind = kind;
    try { localStorage.setItem(libraryKindStore, kind); } catch {}
    openLibraryTab(tab, false);
    libraryTabs.find(button => button.dataset.libraryScope === tab).focus({preventScroll: true});
  }

  function renderSearchEmpty(panel, noMatch, searching, filtered) {
    panel.hidden = !noMatch;
    if (!noMatch) return;
    // Le livre cherché est peut-être dans un autre onglet, hors du dossier ouvert, ou de l'autre côté de Romans | Mangas.
    const elsewhere = searching && !filtered && inLibraryCatalogue() ? searchElsewhere() : null;
    const go = find('[data-search-elsewhere]', panel);
    go.hidden = !elsewhere;
    if (elsewhere) {
      const {tab, kind, count, near} = elsewhere;
      go.textContent = kind === 'mangas' ? (count > 1 ? `Voir ces ${count} tomes` : 'Voir ce tome') : count > 1 ? `Voir ces ${count} romans` : 'Voir ce roman';
      go.onclick = () => showElsewhere(tab, kind, near);
    }
    // Une phrase par ligne : le message ne se coupe pas au milieu d'une phrase.
    const lines = filtered
      ? [searching ? 'Essaie un autre titre ou modifie les filtres.' : 'Essaie de modifier les filtres.']
      : elsewhere?.near ? [`Tu cherchais «\u00a0${elsewhere.near}\u00a0»\u00a0?`, `C’est ${libraryPlaceName(elsewhere.tab, elsewhere.kind)}.`]
      : elsewhere ? [`Rien ${currentFolder() ? 'dans ce dossier' : libraryPlaceName(scope, libraryKind)},`, `mais ${elsewhere.count} ${libraryPlaceName(elsewhere.tab, elsewhere.kind)}.`]
      : ['Ce livre n’est pas encore dans ta bibliothèque.', 'Essaie un autre titre, une autrice ou une saga.'];
    find('p', panel).replaceChildren(...lines.flatMap((line, i) => i ? [document.createElement('br'), line] : [line]));
    find('[data-clear-catalogue-search], [data-clear-search]', panel).hidden = !searching;
    find('[data-clear-result-filters]', panel).hidden = !filtered;
  }

  // Le premier écran d'abord, le reste juste après par paquets ; tout d'un coup quand la page doit garder sa hauteur.
  let drawFirst = false;
  let drawTurn = 0;
  function fillMosaic(mosaic, entries, draw, fast) {
    const turn = ++drawTurn;
    let next = fast ? 36 : entries.length;
    for (const entry of entries.slice(0, next)) mosaic.append(...draw(entry));
    const more = () => {
      if (turn !== drawTurn || !mosaic.isConnected || next >= entries.length) return;
      const tiles = document.createDocumentFragment();
      for (const entry of entries.slice(next, next += 48)) tiles.append(...draw(entry));
      mosaic.append(tiles);
      refreshIcons();
      if (next < entries.length) setTimeout(more, 16);
    };
    if (next < entries.length) requestAnimationFrame(() => setTimeout(more, 0));
    // Tout dessiner d'un coup, pour aller à une lettre pas encore dessinée.
    return () => {
      if (turn !== drawTurn || next >= entries.length) return;
      const rest = entries.slice(next);
      next = entries.length;
      for (const entry of rest) mosaic.append(...draw(entry));
      refreshIcons();
    };
  }
  // Les lettres au bord : seulement dans une longue page triée par titre ou par autrice.
  function railLetters(entries) {
    if (!inLibraryCatalogue() || libraryOrganising || !globalThis.ElpLibraryFinder || entries.length < 30) return [];
    const letters = [...new Set(entries.map(entry => entry.letter).filter(Boolean))];
    return letters.length > 4 ? letters : [];
  }
  function renderCatalogue() {
    const fast = drawFirst;
    drawFirst = false;
    if (inCoverGallery()) {
      renderCoverGallery();
      return;
    }
    const searching = Boolean(catalogueSearch.value.trim());
    const catalogue = catalogues.get(scope);
    const foldersWithBooks = inLibraryCatalogue() && libraryDisplayMode() === 'collections';
    const atLibraryRoot = foldersWithBooks && !currentFolder();
    const placements = atLibraryRoot ? libraryFolderIds() : null;
    const matching = filterBooks(true).filter(book => catalogueIncludes(book) &&
      (!heartsOnly() || hasHeart(book)) && (!placements || !book.folderIds?.some(id => placements.has(id))));
    const redesigned = showingCatalogueList();
    const favorites = scope === 'favorites' && redesigned;
    const emptyList = redesigned && catalogueListIsEmpty();
    const hasFilters = countFilters(activeFilters()) > 0 || heartsOnly();
    const hasVisibleFolders = foldersWithBooks && !folderGrid.hidden;
    if (foldersWithBooks) {
      collectionsPanel.hidden = !hasVisibleFolders;
      booksPanel.hidden = hasVisibleFolders && !matching.length;
    }
    booksHeading.textContent = atLibraryRoot ? 'Livres sans dossier' : 'Mes livres';
    const noResults = !emptyList && !matching.length && !hasVisibleFolders &&
      (searching || (hasFilters && books.some(catalogueIncludes)));
    if (emptyList && !favorites) find('[data-catalogue-empty-description]').textContent = libraryLists[scope].emptyDescription;
    renderSearchEmpty(catalogueNoResults, noResults, searching, hasFilters);
    if (noResults) {
      const section = catalogueSections.find(entry => entry.section.contains(catalogueNoResults));
      if (!section.section.hidden && section.panel.inert) setSectionExpanded(section, true, false);
    }
    catalogueEmptyList.hidden = !emptyList || favorites;
    catalogueFavoritesEmpty.hidden = !emptyList || !favorites;
    catalogueOutput.hidden = noResults || emptyList;
    catalogueCount.textContent = favorites
      ? `${matching.length} ${matching.length === 1 ? 'coup de cœur' : 'coups de cœur'}`
      : countLabel(matching.length);
    saveCatalogueFilter.hidden = !countFilters(activeFilters());
    catalogueFilterNotice.hidden = true;
    if (noResults || emptyList) {
      catalogueOutput.replaceChildren();
      refreshIcons();
      return;
    }
    if (!matching.length) {
      const empty = currentFolder() ? 'Aucun livre dans ce dossier.' : scope === 'genre' ? 'Aucun livre dans cette catégorie.' : libraryLists[scope].empty;
      catalogueOutput.replaceChildren(el('p', 'catalogue-empty', empty));
      return;
    }
    const entries = sortedCatalogueEntries(matching, inLibraryCatalogue() ? librarySort() : catalogue.sort, !favorites);
    const grid = el('ul', 'elp-mosaic');
    const shared = sameTitles(matching);
    // Filtre « Livres audio » : les livres un par un, sans la carte de leur saga (choix de la lectrice, 1er janvier 2027).
    const audioOnly = inLibraryCatalogue() && activeFilters().audio?.length > 0;
    const letters = railLetters(entries);
    const starts = new Map(letters.map(letter => [letter, entries.find(entry => entry.letter === letter)]));
    const draw = entry => {
      const nodes = tiles(entry);
      if (entry.letter && starts.get(entry.letter) === entry) nodes[0].dataset.letter = entry.letter;
      return nodes;
    };
    const tiles = ({first, volumes}) => {
      if (libraryOrganising === 'move' && inLibraryCatalogue()) {
        return volumes.map(book => catalogueBookTile(book, {pickable: true, showSaga: false}));
      }
      if (audioOnly) return volumes.map(book => catalogueBookTile(book, {sagaLine: true}));
      if (favorites || searching) {
        return volumes.map(book => catalogueBookTile(book, {showSaga: false, showVolume: shared(book)}));
      }
      // Une saga dont un seul tome est là s'affiche comme un livre : un seul toucher pour l'ouvrir.
      if (!sagaGroup(first) || volumes.length === 1) {
        return [catalogueBookTile(volumes[0])];
      }
      return catalogueSaga(volumes, first, catalogue.expandedSagas);
    };
    const finish = fillMosaic(grid, entries, draw, fast);
    catalogueOutput.replaceChildren(grid);
    if (letters.length) catalogueOutput.append(globalThis.ElpLibraryFinder.letterRail({
      letters, dock: find('[data-nav-dock]'),
      go: letter => {
        finish();
        find(`[data-letter="${letter}"]`, grid)?.scrollIntoView({block: 'start', behavior: 'instant'});
      },
    }));
    root.toggleAttribute('data-library-letters', letters.length > 0);
    refreshIcons();
  }

  function catalogueBookActions(book) {
    const actions = el('fieldset', 'catalogue-book-actions');
    const label = el('label', '', 'Statut de lecture');
    const select = el('select');
    for (const status of statuses) {
      const option = el('option', '', status);
      option.value = status;
      select.append(option);
    }
    label.append(select);
    const favorite = button('', 'plain', () => save({coupDeCoeur: !book.coupDeCoeur}));
    favorite.append(icon('heart'), document.createTextNode(' Coup de cœur'));
    select.addEventListener('change', async () => {
      const change = await statusChangeFor(book, select.value);
      if (!change) { select.value = book.status || 'À lire'; return; }
      save(change);
    });
    const folderLabel = el('label', '', 'Ajouter à un dossier');
    const folderSelect = el('select');
    folderLabel.append(folderSelect);
    folderSelect.addEventListener('change', () => {
      if (folderSelect.value) save({}, folderSelect.value);
    });
    const synchronize = () => {
      select.value = book.status;
      favorite.setAttribute('aria-pressed', String(Boolean(book.coupDeCoeur)));
      const availableFolders = folders.filter(folder => !book.folderIds?.includes(folder.id));
      folderSelect.replaceChildren(el('option', '', 'Choisir un dossier'));
      folderSelect.firstElementChild.value = '';
      for (const folder of availableFolders) {
        const option = el('option', '', folderPath(folder));
        option.value = folder.id;
        folderSelect.append(option);
      }
      folderLabel.hidden = availableFolders.length === 0;
    };
    async function save(changes, folderId) {
      if (actions.disabled) return;
      const focus = document.activeElement;
      actions.disabled = true;
      const updated = {...book, ...changes};
      try {
        const saved = await storage.putBook(updated, undefined, folderId);
        Object.assign(book, saved);
        const status = find('[data-book-detail-status]', otherBody);
        if (status && actions.isConnected) status.textContent = book.status;
        if (other.hidden) {
          const focusedId = document.activeElement.id;
          renderContent();
          if (focusedId) document.getElementById(focusedId)?.focus({preventScroll: true});
        }
        announce(`${book.title} · Modifications enregistrées.`);
      } catch {
        showStorageError();
      } finally {
        actions.disabled = false;
        synchronize();
        if (focus?.isConnected && !focus.closest('[hidden]')) focus.focus({preventScroll: true});
      }
    }
    synchronize();
    actions.append(label, favorite, folderLabel);
    return actions;
  }

  function bookRow(book) {
    const row = el('article', 'book-row');
    const main = el('button', 'book-main cursor-interaction');
    main.type = 'button';
    main.id = `library-book-${book.id}`;
    main.dataset.book = book.id;
    bindBookGesture(main, () => book);
    main.append(el('span','book-title',book.title + (book.volume ? ` · Tome ${book.volume.replace('.', ',')}` : '')),
      el('span','book-meta',[book.author,book.format,book.status].filter(Boolean).join(' · ')));
    if (book.coverData) {
      const copy = el('span','imported-book-copy');
      copy.append(...main.childNodes);
      main.classList.add('book-with-cover');
      main.replaceChildren(makeCoverImage(book), copy);
    }
    row.append(main, ...bookRowActions(book));
    return row;
  }

  function bookRowActions(book) {
    const actions = el('div','book-actions');
    actions.hidden = true;
    const toggle = button('', 'round', () => {
      const open = actions.hidden;
      for (const panel of all('.book-actions', bookList)) {
        if (panel.hidden) continue;
        panel.hidden = true;
        panel.previousElementSibling.setAttribute('aria-expanded', 'false');
      }
      actions.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    });
    toggle.append(icon('ellipsis'));
    toggle.setAttribute('aria-label', `Actions pour ${book.title}${book.volume ? `, tome ${book.volume}` : ''}`);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', `${root.id}-actions-${book.id}`);
    actions.id = `${root.id}-actions-${book.id}`;
    actions.append(el('h3','','Statut de lecture'));
    for (const status of statuses) {
      const choice = button(status,'menu-row sort-choice', async () => {
        if (book.status === status) {
          actions.hidden = true;
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus({preventScroll: true});
          return;
        }
        choice.disabled = true;
        const change = await statusChangeFor(book, status);
        if (!change) { choice.disabled = false; return; }
        const updated = {...book,...change};
        try {
          await storage.putBook(updated);
        } catch {
          choice.disabled = false;
          showStorageError();
          return;
        }
        Object.assign(book, updated);
        renderContent();
        statusNotice.hidden = false;
        statusNotice.textContent = `${book.title} · Nouveau statut « ${status} ».`;
        const target = find(`#${root.id}-actions-${book.id}`)?.previousElementSibling ??
          (catalogueBack.hidden ? search : catalogueBack);
        target.focus({preventScroll: true});
      });
      choice.setAttribute('aria-pressed', String(status === book.status));
      choice.append(icon('check'));
      actions.append(choice);
    }
    const favorite = button('Coup de cœur', 'menu-row sort-choice', async () => {
      favorite.disabled = true;
      const updated = {...book, coupDeCoeur: !book.coupDeCoeur};
      try {
        await storage.putBook(updated);
      } catch {
        favorite.disabled = false;
        showStorageError();
        return;
      }
      Object.assign(book, updated);
      renderResults();
      const next = find(`#${root.id}-actions-${book.id}`)?.previousElementSibling ?? (catalogueBack.hidden ? search : catalogueBack);
      next.focus({preventScroll: true});
      announce(book.coupDeCoeur ? 'Ajouté aux coups de cœur.' : 'Retiré des coups de cœur.');
    });
    favorite.setAttribute('aria-pressed', String(Boolean(book.coupDeCoeur)));
    actions.append(favorite);
    return [toggle, actions];
  }

  function renderResults() {
    const fast = drawFirst;
    drawFirst = false;
    const query = Boolean(search.value.trim());
    const list = scope === 'genre' ? libraryLists[activeLibraryTab] : libraryLists[scope];
    const here = book => !inLibraryCatalogue() || (catalogueIncludes(book) && (!heartsOnly() || hasHeart(book)));
    let matching = filterBooks(true).filter(book => query ? here(book) : (
      (scope !== 'genre' || book.genres.includes(selectedGenre.name)) &&
      (scope !== 'collection' || collection.ids.includes(book.id)) && (!list || list.includes(book))
    ));
    // Une faute de frappe : les livres les plus proches s'affichent tout de suite, sous la question.
    // Le titre exact rangé ailleurs passe avant : le message dit où il est.
    const near = query && !matching.length && inLibraryCatalogue() && !filterBooks(true, activeFilters(), false).length
      ? nearestBooks(filterBooks(false).filter(here)) : null;
    if (near) matching = near.books;
    searchNear.hidden = !near;
    if (near) {
      searchNearAsk.hidden = !near.label;
      searchNearAsk.textContent = `Tu cherchais «\u00a0${near.label}\u00a0»\u00a0?`;
      searchNearAsk.onclick = () => { correctSearch(near.label); search.focus({preventScroll: true}); };
      const line = near.label ? `Rien d’exact pour «\u00a0${search.value.trim()}\u00a0».` : 'Rien d’exact. Les livres les plus proches\u00a0:';
      if (searchNearLine.textContent !== line) searchNearLine.textContent = line;
    }
    find('[data-results-title]').textContent = query ? 'Résultats' : scope === 'genre' ? selectedGenre.name : scope === 'collection' ? collection.name : (list?.title ?? 'Tous les livres');
    find('[data-results-count]').textContent = countLabel(matching.length);
    const noMatch = query && !matching.length;
    results.toggleAttribute('data-library-search-results', query);
    resultsHeader.hidden = noMatch || inLibraryCatalogue();
    renderSearchEmpty(searchEmpty, noMatch, query, countFilters(activeFilters()) > 0 || (inLibraryCatalogue() && heartsOnly()));
    bookList.hidden = noMatch;
    const ordered = query ? sortedCatalogueEntries(matching, inLibraryCatalogue() ? librarySort() : bookSort).flatMap(entry => entry.volumes)
      : sagaGroups(matching).flat();
    if (query) {
      if (noMatch) bookList.replaceChildren();
      else {
        const mosaic = el('ul', 'elp-mosaic');
        mosaic.setAttribute('aria-label', 'Livres trouvés');
        const shared = sameTitles(ordered);
        let arrival = 0;
        fillMosaic(mosaic, ordered, book => {
          const tile = catalogueBookTile(book, {showSaga: false, showVolume: shared(book), linkId: `library-book-${book.id}`});
          tile.style.setProperty('--arrival', Math.min(arrival++, 8) * 170 + 'ms');
          return [tile];
        }, fast);
        bookList.replaceChildren(mosaic);
        if (!bookmark.hidden) placeBookmark();
      }
    } else bookList.replaceChildren(...ordered.map(bookRow));
    if (!matching.length && !query) {
      const message = countFilters(activeFilters()) ? 'Aucun livre ne correspond.'
        : (scope === 'genre' ? null : list?.empty) ?? 'Aucun livre dans cette sélection.';
      bookList.append(el('p', 'empty', message));
    }
    refreshIcons();
  }

  function markBottomPage(page) {
    for (const item of all('[data-bottom-page]')) {
      if (item.dataset.bottomPage === page) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    placeNavMedallion();
    queueMicrotask(() => refreshNavNews?.());
  }

  /* Barre du bas : le médaillon glisse sous l'onglet ouvert (sauf Lecture, qui a son propre rond). */
  const navDock = find('[data-nav-dock]');
  const navMedallion = find('[data-nav-medallion]', navDock);
  function placeNavMedallion({instant = false} = {}) {
    const current = find('[aria-current="page"]:not(.nav-reading)', navDock);
    navDock.toggleAttribute('data-medallion', Boolean(current));
    if (!current || !navDock.offsetWidth) return;
    if (instant) navMedallion.classList.add('no-motion');
    const x = current.offsetLeft + current.offsetWidth / 2;
    drawNavWave(x);
    navMedallion.style.transform = `translateX(${Math.round(x)}px)`;
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => navMedallion.classList.remove('no-motion')));
  }
  /* Vague en berceau : un arc concentrique au médaillon, raccordé à la barre par deux congés
     tangents, au bord droit de la barre ou à son arrondi pour les onglets du bout. */
  function drawNavWave(x) {
    const h = navDock.offsetHeight;
    const width = navDock.clientWidth;
    const top = -.25;
    const cy = h * .05;
    const bump = h * .35 + h * .09;
    const fillet = h * .2;
    const corner = h / 2 - .25;
    const side = dir => {
      // Congé tangent à la ligne du haut…
      let a = Math.sqrt((bump + fillet) ** 2 - (cy - top + fillet) ** 2);
      let center = [dir * a, top - fillet];
      let start = [dir * a, top];
      const cornerX = dir < 0 ? -x + h / 2 - .5 : width + .5 - x - h / 2;
      if (dir * (center[0] - cornerX) > 0) {
        // …ou, trop près du bout, tangent à l'arrondi de la barre.
        const k = [cornerX, h / 2 - .5];
        const r1 = bump + fillet, r2 = corner + fillet;
        const dx = k[0], dy = k[1] - cy, d = Math.hypot(dx, dy);
        const along = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
        const off = Math.sqrt(Math.max(0, r1 * r1 - along * along));
        const ux = dx / d, uy = dy / d;
        const options = [[along * ux - off * uy, cy + along * uy + off * ux], [along * ux + off * uy, cy + along * uy - off * ux]];
        center = options[0][1] < options[1][1] ? options[0] : options[1];
        start = [k[0] + (center[0] - k[0]) * corner / r2, k[1] + (center[1] - k[1]) * corner / r2];
      }
      const touch = [center[0] * bump / (bump + fillet), cy + (center[1] - cy) * bump / (bump + fillet)];
      return {start, touch};
    };
    const left = side(-1), right = side(1);
    const n = value => Math.round(value * 100) / 100;
    const angle = point => Math.atan2(point[1] - cy, point[0]);
    let span = angle(right.touch) - angle(left.touch);
    if (span < 0) span += Math.PI * 2;
    const outline = `M${n(left.start[0])} ${n(left.start[1])}A${n(fillet)} ${n(fillet)} 0 0 0 ${n(left.touch[0])} ${n(left.touch[1])}`
      + `A${n(bump)} ${n(bump)} 0 ${span > Math.PI ? 1 : 0} 1 ${n(right.touch[0])} ${n(right.touch[1])}`
      + `A${n(fillet)} ${n(fillet)} 0 0 0 ${n(right.start[0])} ${n(right.start[1])}`;
    const floor = n(Math.max(2, left.start[1], right.start[1]) + 1);
    const fill = `${outline}L${n(right.start[0])} ${floor}L${n(left.start[0])} ${floor}Z`;
    for (const [selector, d] of [['[data-nav-wave-line]', outline], ['[data-nav-wave-fill]', fill]]) {
      const path = find(selector, navMedallion);
      path.setAttribute('d', d);
      path.style.d = `path("${d}")`;
    }
  }
  new ResizeObserver(() => placeNavMedallion({instant: true})).observe(navDock);

  /* Rond Lecture : le livre ouvert et l'anneau de progression. La couverture du livre en cours
     n'y est plus : la carte flottante de l'accueil la montre déjà. */
  function refreshNavReading() {
    const book = importedReading();
    const round = find('[data-nav-reading]', navDock);
    const coverHost = find('[data-nav-reading-cover]', round);
    const button = round.closest('button');
    const progress = Math.max(0, Math.min(100, Number(book?.progress) || 0));
    coverHost.replaceChildren();
    round.classList.remove('has-cover');
    round.classList.toggle('has-book', Boolean(book));
    const ring = find('[data-nav-reading-ring]', round);
    ring.setAttribute('stroke-dasharray', `${(2 * Math.PI * 29 * progress / 100).toFixed(1)} 999`);
    // À 0 %, le bout arrondi de l'anneau laissait un point en haut du rond.
    ring.style.visibility = progress > 0 ? '' : 'hidden';
    // Sous le rond : la progression du livre en cours (« 42 % »), sinon « Lecture ».
    const word = find('[data-nav-reading-label]', button);
    word.textContent = book ? `${progress} %` : 'Lecture';
    word.classList.toggle('is-progress', Boolean(book));
    const reading = readingBooks();
    button.setAttribute('aria-label', book ? `Lecture : reprendre ${book.title}, ${progress} %` : 'Lecture');
    if (reading.length > 1) {
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-keyshortcuts', 'Shift+Enter');
      button.setAttribute('aria-description', 'Appui long : choisir parmi tes livres en cours');
    } else {
      button.removeAttribute('aria-haspopup');
      button.removeAttribute('aria-keyshortcuts');
      button.removeAttribute('aria-description');
    }
  }
  // Livres en cours, le dernier ouvert d'abord (appui long sur le rond Lecture).
  // Un livre écouté dans une autre appli n'est jamais dans la barre de l'accueil (choix de la lectrice, 1er janvier 2027),
  // sauf si elle le lit aussi ici.
  const heardAway = book => Boolean(globalThis.ElpEcoutes?.elsewhere(book)) && !(canOpenBookReader(book) && book.lastReadingAt);
  function readingBooks() {
    return books.filter(book => book.status === 'En cours' && !heardAway(book))
      .sort((a, b) => ((b.lastReadingAt || 0) - (a.lastReadingAt || 0)) || ((b.updatedAt || 0) - (a.updatedAt || 0)));
  }

  let renderHeld = false;
  function renderContent() {
    if (renderHeld) return;
    if (root.dataset.sidebarOpen === 'true') renderSidebarCounts();
    updateLibraryOrganising();
    find('[data-search-caption]').hidden = true;
    const librarySearch = inLibraryCatalogue();
    discovery.hidden = !librarySearch;
    const host = librarySearch ? discovery : resultsHome;
    if (results.parentElement !== host) host.append(results);
    if (!librarySearch || !search.value.trim()) dismissBookmark();
    markBottomPage(scope === 'decouverte' ? 'decouverte' : inLibraryCatalogue() || inCoverGallery() ? 'library' : 'home');
    refreshSidebarPage();
    syncCatalogueView();
    root.toggleAttribute('data-accueil-page', scope === 'home');
    if (scope === 'decouverte') {
      discoveryPage.render();
      return;
    }
    if (catalogues.has(scope)) {
      if (!catalogueView.hidden) {
        const title = catalogueTitleText();
        catalogueView.toggleAttribute('data-category-catalogue', scope === 'genre' || (!librarySearch && Boolean(currentFolder())));
        catalogueTitle.setAttribute('aria-label', title);
        const [initial, ...rest] = title;
        find('.elp-script', catalogueTitle).textContent = initial;
        find('.elp-heading-rest', catalogueTitle).textContent = rest.join('');
        catalogueSearchForm.setAttribute('aria-label', `Rechercher dans « ${title} »`);
        const query = librarySearch && Boolean(search.value.trim());
        const searching = query || recentOpen();
        catalogueView.toggleAttribute('data-discovery-active', searching);
        updateCatalogueMode();
        renderFolderPath();
        if (librarySearch) {
          find('[data-clear-search]', discovery).hidden = !search.value;
          find('[data-save-filter]', results).hidden = !countFilters(applied);
          results.hidden = !query;
          renderRecent();
          renderLibraryCarousel(searching ? null : libraryCarouselViews[scope]);
          if (query) renderResults();
          if (searching) return;
        }
        drawCollections();
        renderCatalogue();
        updateArrangeBar();
      }
      return;
    }
    const home = scope === 'home';
    const emptyLibrary = home && books.length === 0;
    const searching = Boolean(search.value.trim());
    const showResults = !emptyLibrary && (!home || searching);
    find('[data-library-empty]').hidden = !emptyLibrary;
    statusNotice.hidden = true;
    statusNotice.textContent = '';
    const accueilOn = home && !emptyLibrary && !searching;
    genreHeading.hidden = true;
    tabRow.hidden = true;
    grid.hidden = showResults || emptyLibrary || accueilOn;
    listAccess.hidden = showResults || emptyLibrary || accueilOn;
    listAccessLabel.textContent = libraryLists[activeLibraryTab].action;
    results.hidden = !showResults;
    find('[data-save-filter]').hidden = !countFilters(applied);
    filterNotice.hidden = true;
    filterNotice.textContent = '';
    find('[data-clear-search]').hidden = !search.value;
    for (const tab of tabs) {
      const value = tab.dataset.libraryTab;
      tab.setAttribute('aria-pressed', String(value === activeLibraryTab));
      find('[data-tab-count]', tab).textContent = String(books.filter(libraryLists[value].includes).length);
    }
    refreshReadingCover();
    find('[data-current-reading]', libraryContent).hidden = true;
    const showRecentSearches = recentOpen();
    renderAccueil(accueilOn && !showRecentSearches);
    const now = new Date();
    renderHello(home && !emptyLibrary && !searching && !showRecentSearches, now);
    if (home) renderAnnualGoal(now);
    renderRecent();
    renderPill(home && !emptyLibrary);
    if (showResults) renderResults(); else if (!accueilOn) renderGrid();
  }

  // D'où elle vient quand elle ouvre « Mes sagas », « Coups de cœur »… : le bouton de retour y ramène.
  let catalogueFrom = 'home';
  // Page ouverte depuis une rangée de l'Accueil : au retour, l'Accueil reprend à la même hauteur.
  let homeReturnTop = null;
  function leaveHome(open) {
    const top = window.scrollY;
    open();
    homeReturnTop = top;
  }
  function returnHome() {
    const top = homeReturnTop;
    setScope('home');
    if (top) window.scrollTo({top, behavior: 'instant'});
  }
  // Où elle en était dans Ma bibliothèque en partant vers une autre page : onglet, dossier, recherche, hauteur.
  let libraryPlace = null;
  function rememberLibraryPlace() {
    if (!inLibraryCatalogue()) return;
    libraryPlace = {tab: scope, mode: catalogueMode, trail: [...folderTrail], query: search.value, favorite: favoritesOnly,
      top: other.hidden ? window.scrollY : (libraryBookReturn ?? catalogueReturn)?.top ?? 0};
  }
  function returnToLibrary() {
    rememberLibraryPlace();
    const {tab, mode, trail, query, favorite, top} = libraryPlace;
    renderHeld = true;
    try { setScope(tab); } finally { renderHeld = false; }
    // Un dossier supprimé entre-temps : on revient au dernier qui existe encore.
    for (const entry of trail) {
      const folder = folders.find(item => item.id === entry.folder.id);
      if (!folder) break;
      folderTrail.push({...entry, folder});
    }
    catalogueMode = mode;
    search.value = query;
    favoritesOnly = favorite;
    activeLibraryTab = tab;
    drawFirst = !top;
    renderContent();
    expandVisibleCatalogueSections();
    if (top) window.scrollTo({top, behavior: 'instant'});
    libraryTabs.find(button => button.dataset.libraryScope === tab).focus({preventScroll: true});
  }
  function setScope(view, value = null) {
    if (view !== scope && !catalogues.has(view)) rememberLibraryPlace();
    if (view === 'home') homeReturnTop = null;
    if (catalogues.has(view) && scope !== view) catalogueFrom = inLibraryRoot() ? scope : catalogues.has(scope) ? catalogueFrom : 'home';
    libraryOrganising = '';
    closeFolderForm();
    dismissImport();
    const entering = catalogues.has(view);
    const changeCatalogue = (scope !== view || folderTrail.length > 0 || catalogueMode !== 'overview' || view === 'genre') &&
      (catalogues.has(scope) || entering);
    if (changeCatalogue) resetCatalogueSections();
    if (view === 'decouverte' && scope !== view) discoveryPage.enter();
    scope = view;
    catalogueMode = 'overview';
    folderTrail.length = 0;
    catalogueReturn = null;
    if (catalogues.has(scope)) {
      catalogueSearch.value = '';
      favoritesOnly = false;
    }
    selectedGenre = view === 'genre' ? value : null;
    collection = view === 'collection' ? value : null;
    search.value = '';
    other.hidden = true;
    showWindow();
    renderContent();
    if (view === 'decouverte') {
      window.scrollTo({top: 0, behavior: 'auto'});
      void releaseWatch.refresh(true);
    }
    if (changeCatalogue) {
      window.scrollTo({top: 0, behavior: 'auto'});
      if (entering) animateCatalogueSections();
    }
  }

  function openCatalogue(view = 'all') {
    setScope(view);
    const focus = inCoverGallery() ? galleryBack : inLibraryRoot()
      ? libraryTabs.find(tab => tab.dataset.libraryScope === scope) : catalogueTitle;
    focus.focus({preventScroll: true});
  }

  const coverAssets = './vendor/';
  let pdfEngine;
  let closeImport = () => {};

  const coverReader = createCoverReader({
    zip: window.JSZip,
    getPdfEngine: () => {
      pdfEngine ||= import(coverAssets + 'pdf.min.mjs').then(pdf => {
        pdf.GlobalWorkerOptions.workerSrc = coverAssets + 'pdf.worker.min.mjs?v=pdf-memoire-1';
        return pdf;
      }).catch(() => {
        pdfEngine = null;
        throw Error('Le lecteur PDF n’a pas pu se charger. Vérifie ta connexion, puis réessaie.');
      });
      return pdfEngine;
    },
    createCanvas: (width,height) => {
      const canvas = el('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    },
    parseXml: text => new DOMParser().parseFromString(text, 'application/xml'),
    decodeImage: async blob => {
      if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(blob); } catch { /* Use the browser image decoder for formats it handles separately. */ }
      }
      const url = URL.createObjectURL(blob);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return {native: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url)};
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
    },
  });


  function dismissImport() {
    if (bookFolderForm) closeFolderForm();
    dismissBook();
    closeImport();
    closeImport = () => {};
    if (!addBookPage.hidden) {
      addBookPage.hidden = true;
      addBookPage.replaceChildren();
    }
    root.removeAttribute('data-adding-book');
  }

  // Empreinte d’un fichier : elle reconnaît un livre déjà importé.
  async function fileDigest(file) {
    return bookDocument.fingerprint(file);
  }

  // Le livre choisi est-il déjà dans la bibliothèque ? Même fichier, même ISBN ou même fiche du catalogue,
  // sinon même titre et même autrice (l’ordre du prénom et du nom ne compte pas).
  async function findTwinBook(candidate) {
    const fingerprint = candidate.file ? await fileDigest(candidate.file) : '';
    const sameFile = fingerprint && books.find(book => book.fileFingerprint === fingerprint || book.id === 'cover-import-' + fingerprint);
    if (sameFile) return {book: sameFile, sameFile: !await fileGone(sameFile, candidate.file)};
    const words = value => key(String(value || '')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const names = value => words(value).split(' ').filter(Boolean).sort().join(' ');
    const title = words(candidate.title);
    const author = names(candidate.author);
    const code = candidate.isbn;
    // Deux tomes d’une même saga portent souvent le même titre : un numéro de tome différent suffit à les distinguer.
    const tome = value => String(value ?? '').trim().replace(',', '.').replace(/^0+(?=\d)/, '');
    const wanted = tome(candidate.volume);
    const sameTome = book => !wanted || !tome(book.volume) || tome(book.volume) === wanted;
    const twin = books.find(book => (code && book.isbn === code) || (candidate.id && book.catalogueId === candidate.id) ||
      (title && author && words(book.title) === title && names(book.author) === author && sameTome(book)));
    return twin ? {book: twin, sameFile: false} : null;
  }

  // Le fichier de cette fiche n'est plus dans le Drive (supprimé, ou à la corbeille), alors qu'elle en choisit un autre.
  async function fileGone(book, file) {
    const id = book?.archive?.id;
    if (!id || book.hasDocument || id === file?.driveArchive?.id || !navigator.onLine || !storage.drive?.ready) return false;
    return Boolean(await storage.drive.gone?.(id));
  }

  // « Remplacer le fichier » : la fiche reste telle quelle, seul le fichier du livre change.
  async function replaceTwinFile(existing, file, format) {
    const fingerprint = await fileDigest(file);
    const saved = await storage.putBook({...existing, fileFingerprint: fingerprint, format: format || existing.format, updatedAt: Date.now(),
      // Un autre fichier : ce que l'app savait des images de l'ancien ne vaut plus.
      ...(existing.webtoon != null && fingerprint !== existing.fileFingerprint ? {webtoon: null} : {})}, file);
    Object.assign(existing, saved);
  }

  // stay : un tome d'une série enregistrée tome par tome (manga) ; la page d'ajout reste ouverte jusqu'au dernier.
  async function saveAddedBook(data, reading, folderId, isCurrent, onUploadProgress, {stay = false} = {}) {
    // distinct : « C’est un autre livre », ce livre ne se rattache jamais à une fiche déjà là.
    const {file, id: catalogueId, isbns, distinct, ...details} = data;
    const {statusChosen, promesse, pagesEdited, ...readingFields} = reading;
    let fingerprint;
    if (file) {
      fingerprint = await fileDigest(file);
      if (!isCurrent()) return;
    }
    const documentId = fingerprint && 'cover-import-' + fingerprint;
    const code = details.isbn || (isbns?.length === 1 ? isbns[0] : '');
    const existing = books.find(book => (documentId && (book.id === documentId || book.fileFingerprint === fingerprint)) ||
      (!distinct && ((catalogueId && book.catalogueId === catalogueId) || (code && book.isbn === code))));
    const keepNewSummary=details.summarySource==='manual' || (details.summary && existing?.summarySource!=='manual');
    const summaryRecord=keepNewSummary ? details : existing;
    const imported = {
      genres: [], subgenres: [], tropes: [],
      ...existing, ...details, ...(existing && !statusChosen ? {} : readingFields),
      summary:summaryRecord?.summary ?? '',
      summarySource:summaryRecord?.summarySource,
      saga: details.series ?? details.saga ?? existing?.saga ?? existing?.series ?? "",
      spinOffOf: details.spinOffOf ?? existing?.spinOffOf ?? "",
      pageCount:pagesEdited ? promesse?.pages : existing?.promesse?.pages || existing?.pages || details.pageCount || existing?.pageCount,
      ...(promesse ? {promesse:{...promesse,pages:pagesEdited ? promesse.pages : existing?.promesse?.pages || existing?.pages || details.pageCount || promesse.pages}} : {}),
      id: existing?.id ?? documentId ?? (catalogueId && !distinct ? 'catalogue:' + catalogueId : 'paper:' + crypto.randomUUID()),
      isbn: code || existing?.isbn || '',
      catalogueId: catalogueId || existing?.catalogueId,
      coverData: details.coverData || existing?.coverData,
      fileFingerprint: fingerprint || existing?.fileFingerprint,
      format: !file && existing && existing.format !== 'Papier' ? existing.format : details.format,
      updatedAt: Date.now(),
      addedAt: existing?.addedAt ?? Date.now(),
    };
    if (imported.status === 'Terminé' && statusChosen && Object.hasOwn(readingFields,'readingOpinion') && existing?.readingSheet) {
      imported.readingSheet = typeof existing.readingSheet === 'string' ? readingFields.readingOpinion
        : {...existing.readingSheet,text:readingFields.readingOpinion};
    }
    // « Je l'écoute dans une autre appli » : s'ajoute à ce que la fiche savait déjà de son écoute.
    if (reading.listening) imported.listening = {...existing?.listening, ...reading.listening};
    imported.series = imported.saga;
    if (imported.status === 'À lire' && !imported.readingPriority) imported.readingPriority = 'Bientôt';
    if (imported.status === 'Terminé' && !imported.finishedAt && !imported.finishDateUnknown) imported.finishedAt = Date.now();
    const position = reading.readingPosition;
    if (position?.unit === 'chapter') imported.chapter = position.value;
    if (position?.unit === 'percent') imported.progress = position.value;
    if (scope === 'genre' && !imported.genres.includes(selectedGenre.name)) {
      imported.genres = [...imported.genres, selectedGenre.name];
    }
    if (!isCurrent()) return;
    const book = typeof createReadingStorage === 'function'
      ? await storage.putBook(imported, file, folderId, onUploadProgress)
      : await storage.putBook(imported, file, folderId);
    rememberBookTags(book, existing);
    if (existing) Object.assign(existing, book);
    else books.unshift(book);
    options.author = sorted(unique(books.map(item => item.author).filter(Boolean)));
    options.trope = sorted(unique(books.flatMap(item => item.tropes)));
    if (stay) return book;
    if (isCurrent()) {
      returnFromSecondary();
      if (!catalogues.has(scope)) renderContent();
      // Un livre écouté ailleurs : sa fiche s'ouvre, pour y noter sa durée et où elle en est.
      if (reading.listening) openSecondary('book', existing || book, null, {fromLibrary: true});
    } else if (other.hidden) {
      renderContent();
    }
    return book;
  }

  // Les tomes d'une série de manga ajoutés d'un coup (manga-ajout.js), un après l'autre.
  async function saveAddedTomes(entries, isCurrent, onProgress) {
    for (const [index, {data, reading, folderId}] of entries.entries()) {
      if (!isCurrent()) return false;
      onProgress?.(index, entries.length);
      if (!await saveAddedBook(data, reading, folderId, isCurrent, undefined, {stay: index < entries.length - 1})) return false;
    }
    onProgress?.(entries.length, entries.length);
    return true;
  }

  // 5a (choix de la lectrice, 20 déc.) : le tome ajouté prend la place des chapitres en scan qu'il contient.
  // Ce qu'elle a lu passe sur le tome s'il est « À lire », ou « En cours » sans page : lu si tous les chapitres du tome l'étaient,
  // sinon en cours, repris à peu près à la bonne page (les pages des chapitres d'avant, sans les pages du début du tome).
  // Rien n'est supprimé tant que le tome n'est pas dans la bibliothèque avec son fichier. Rend true si c'est fait.
  async function replaceChapters(seriesName, tomeNumber, ids, range = null) {
    const key = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '');
    const chapters = ids.map(id => books.find(book => book.id === id)).filter(book => Number(book?.scanChapter) > 0)
      .sort((a, b) => Number(a.scanChapter) - Number(b.scanChapter));
    if (!chapters.length) return true;
    const {chapterResume} = globalThis.ElpMangaSerie || await import('./manga-serie.js?v=voix-2');
    const tome = books.find(book => !(Number(book.scanChapter) > 0) && canOpenBookReader(book) && key(book.saga || book.series) === key(seriesName)
      && Number(String(book.volume ?? '').replace(',', '.')) === Number(tomeNumber));
    if (!tome) return false;
    const resume = chapterResume(chapters, range);
    const started = chapters.filter(book => book.status === 'Terminé' || book.status === 'Lu' || book.status === 'En cours');
    const blank = !tome.readingPosition && !(Number(tome.progress) > 0);
    if (resume && (tome.status === 'À lire' || tome.status === 'En cours' && blank)) {
      const changes = {updatedAt: Date.now(), readingStart: tome.readingStart || started[0].readingStart || null, readingPriority: null};
      if (resume.done) {
        const last = chapters.at(-1);
        Object.assign(changes, {status: 'Terminé', readingEnd: last.readingEnd || null, finishedAt: last.finishedAt || null,
          finishDateUnknown: !last.readingEnd && !last.finishedAt, progress: 100});
      } else {
        const total = Number(tome.pageCount) || 0;
        // Pages d'un chapitre : les siennes, sinon la moyenne des autres, sinon une part égale du tome.
        // (CBR : son nombre d'images, connu par le repérage gardé avec sa fiche)
        const pagesIn = book => Number(book?.pageCount) || (book?.rarIndex?.entries || []).filter(([name]) => /\.(?:jpe?g|png|webp|gif)$/i.test(name)).length;
        const known = chapters.map(pagesIn).filter(Boolean);
        const usual = known.length ? known.reduce((sum, count) => sum + count, 0) / known.length : total / Math.max(1, resume.to - resume.from + 1);
        let before = 0;
        for (let n = resume.from; n < resume.chapter; n++) before += pagesIn(chapters.find(book => Number(book.scanChapter) === n)) || usual;
        const inChapter = resume.current ? Math.max(0, (Number(resume.current.readingPosition?.value) || 1) - 1) : 0;
        const page = Math.min(total || Infinity, Math.round(before) + inChapter + 1);
        const percent = total ? Math.min(99, Math.round(100 * (page - 1) / total)) : 0;
        Object.assign(changes, {status: 'En cours', progress: percent, chapter: resume.chapter,
          readingPosition: {unit: 'page', value: page, page, percent, chapter: resume.chapter},
          lastReadingAt: Math.max(...started.map(book => Number(book.lastReadingAt) || 0)) || Date.now()});
      }
      Object.assign(tome, await storage.patchBook(tome.id, changes));
    }
    updateStoredLibrary(await storage.removeSelection({books: chapters.map(book => book.id), folders: []}));
    renderContent();
    return true;
  }

  function bookFolderOptions() {
    return {
      findFolder: id => folders.find(folder => folder.id === id),
      folderEntries: bookFolderEntries,
      folderLabel: folderPath,
      createFolder: createLibraryFolder,
      folderHome: scope === 'favorites' ? 'list:all' : folderTrail[0]?.folder.parent ?? folderParent(),
    };
  }

  // ---------- Livres audio (1er et 2 janvier 2027) ----------
  // Le fichier reste dans son Drive ; la fiche garde la liste des pistes (audio-livre.js) et où en est la voix (listening.place).
  async function linkAudio(book, found) {
    const voices = globalThis.ElpAjoutAudio.voices(found), same = book.audio?.archive?.id === found.archive.id;
    const listening = {...book.listening, minutes: Math.round(found.audio.seconds / 60), ...(voices.length ? {voices} : {}), ...(same ? {} : {place: null})};
    // Il s'écoute maintenant ici : le crayon pour noter une autre appli s'en va, le temps déjà noté reste.
    if (listening.elsewhere && book.status !== 'Terminé') listening.elsewhere = false;
    Object.assign(book, await storage.patchBook(book.id, {audio: found.audio, listening, updatedAt: Date.now()}));
    globalThis.ElpLecteur.refresh(book);
    void globalThis.ElpEcouter.nameChapters(book);
  }
  function changeAudio(book, done) {
    globalThis.ElpDriveAjout.audioSheet(root, {drive: storage.drive, books: () => books, async onAudio(found) {
      try { await linkAudio(book, found); done(); globalThis.ElpToast?.('L’audio est changé'); } catch (error) { showStorageError(error); }
    }});
  }
  // Elle supprime le fichier de son Drive une fois le livre écouté : la fiche oublie le fichier, et garde « Écouté », les dates et les heures.
  async function forgetAudio(book, done) {
    const id = book.audio?.archive?.id;
    if (!id || book.status !== 'Terminé' || !navigator.onLine || !storage.drive?.ready || globalThis.ElpLecteur?.wanted) return;
    if (!await storage.drive.gone(id) || book.audio?.archive?.id !== id || book.status !== 'Terminé') return;
    Object.assign(book, await storage.patchBook(book.id, {audio: null, listening: {...book.listening, place: null}, updatedAt: Date.now()}));
    globalThis.ElpLecteur?.refresh(book);
    done();
  }
  async function removeAudio(book, done) {
    const before = {audio: structuredClone(book.audio), listening: structuredClone(book.listening ?? null)};
    Object.assign(book, await storage.patchBook(book.id, {audio: null, listening: {...book.listening, place: null}, updatedAt: Date.now()}));
    globalThis.ElpLecteur.refresh(book);
    tagUi.toastIn(null)('L’audio est retiré', async () => {
      try { Object.assign(book, await storage.patchBook(book.id, {...before, updatedAt: Date.now()})); done(); } catch (error) { showStorageError(error); }
    });
  }

  // linkTo : « Ajouter le fichier » d'un livre ajouté sans fichier (choix de la lectrice, 18 déc.) : le fichier choisi se relie à sa fiche.
  function showAddBook(existing, returnToBook, {finishing = false, slide = null, linkTo = null, linkStart = null} = {}) {
    const template = find('template[data-add-book-template]');
    addBookPage.append(template.content.cloneNode(true));
    addBookPage.hidden = false;
    const stage = find('#elp-add-book', addBookPage);
    // La fiche telle qu'elle est à l'ouverture du formulaire : à l'enregistrement, seul ce qu'elle a changé part (lot 3).
    const opened = existing && structuredClone(existing);
    stage.dataset.theme = root.dataset.theme;
    root.setAttribute('data-adding-book', '');
    window.scrollTo({top: 0, behavior: 'auto'});
    closeImport = mountAddBook(stage, {
      engine: coverReader, veille: releaseWatch.lookup,
      folderOptions: bookFolderOptions(),
      initialFolder: existing ? folders.find(f => f.id === existing.folderIds?.[0]) : currentFolder(),
      initialBook: existing, finishing, initialSlide: slide,
      saveBook: existing ? async (draft, reading, folderId, current) => {
        const changes = {};
        for (const field of ['title','author','series','volume','spinOffOf','sagaRelation','genres','subgenres','tropes','summary','summarySource','publicationDate','pageCount','readingPriority','coverData','epoque','ambiance']) {
          if (field in draft) changes[field] = draft[field];
        }
        // La couverture n’est renvoyée que si elle a changé : sinon chaque modification en déposait une copie de plus.
        if (changes.coverData === opened.coverData) delete changes.coverData;
        if(reading.readingJournal){for(const key of ["readingJournal","readingPosition","chapter","progress"])if(key in reading)changes[key]=reading[key]}
        if (existing.status === 'Terminé' && reading.status === 'Terminé') {
          for (const field of ['readingStart','readingEnd','rating','coupDeCoeur','readingOpinion']) changes[field]=reading[field];
          if (reading.tomeRecap) changes.tomeRecap = reading.tomeRecap;
          if (existing.readingSheet) changes.readingSheet=typeof existing.readingSheet === 'string' ? reading.readingOpinion
            : {...existing.readingSheet,text:reading.readingOpinion};
        }
        // Livre en cours : la date de début se modifie dans « Progression ».
        if (existing.status === 'En cours' && reading.status === 'En cours' && 'readingStart' in reading) changes.readingStart = reading.readingStart;
        changes.saga = draft.series ?? existing.saga;
        changes.promesse = {...existing.promesse,...reading.promesse};
        if (folderId !== undefined) {
          changes.folderIds = [...new Set([folderId,...(existing.folderIds || []).slice(1)].filter(Boolean))];
        }
        for (const field of Object.keys(changes)) if (changes[field] === undefined || ElpFusion.same(changes[field], opened[field])) delete changes[field];
        const seen = Object.fromEntries(Object.keys(changes).filter(field => field !== 'coverData').map(field => [field, opened[field]]));
        const updated = await storage.patchBook(existing.id,changes,seen);
        rememberBookTags(updated, existing);
        Object.assign(existing,updated);
        if (current()) returnToBook();
      } : saveAddedBook,
      close: existing ? returnToBook : linkTo ? () => openSecondary('book', linkTo, undefined, {fromLibrary: true}) : returnFromSecondary,
      linkTo, linkStart,
      linkFile: existing ? null : (book, file, format) => replaceTwinFile(book, file, format),
      fileGone: existing ? null : fileGone,
      home() {
        setScope('home');
        window.scrollTo({top: 0, behavior: 'instant'});
        sidebarToggle.focus({preventScroll: true});
      },
      openSidebar: button => setSidebarOpen(true, button),
      bookTagOptions,
      refreshIcons,
      findTwin: existing ? null : findTwinBook,
      libraryBooks: () => books,
      saveTomes: existing ? null : saveAddedTomes,
      replaceChapters: existing ? null : replaceChapters,
      // « Modifier ma fiche » d'une série de manga : les tomes changés un par un, puis retour à la fiche.
      patchTomes: existing ? async (entries, isCurrent, onProgress) => {
        for (const [index, {book, changes}] of entries.entries()) {
          if (!isCurrent()) return false;
          onProgress?.(index, entries.length);
          const updated = await storage.patchBook(book.id, {...changes, updatedAt: Date.now()});
          Object.assign(book, updated);
        }
        onProgress?.(entries.length, entries.length);
        if (isCurrent()) returnToBook();
        return true;
      } : null,
      openTwin: existing ? null : book => openSecondary('book', book, undefined, {fromLibrary: true}),
      // Livre audio : relié à sa fiche, qui s'ouvre avec un petit mot.
      linkAudio: existing ? null : async (book, found) => {
        await linkAudio(book, found);
        openSecondary('book', book, null, {fromLibrary: true});
        globalThis.ElpToast?.('L’audio est relié à ta fiche');
      },
      replaceTwinFile: existing ? null : async (book, file, format) => {
        await replaceTwinFile(book, file, format);
        openSecondary('book', book, undefined, {fromLibrary: true});
      },
    });
    // Choisir le fichier dans Google Drive (drive-ajout.js).
    if (!existing) globalThis.ElpDriveAjout?.attach(stage, {drive: storage.drive, books: () => books});
  }

  function makeCoverImage(book) {
    const image = el('img','official-cover');
    setCover(image, book.coverData);
    image.alt = `Couverture de ${book.title}`;
    image.decoding = 'async';
    return image;
  }

  function importedReading() {
    return books.filter(book => book.status === 'En cours' && !heardAway(book))
      .reduce((current, book) => {
        if (!current) return book;
        const recent = (book.lastReadingAt || 0) - (current.lastReadingAt || 0);
        return (recent || (book.updatedAt || 0) - (current.updatedAt || 0)) > 0 ? book : current;
      }, null);
  }

  function resumeCurrentBook(source) {
    openSecondary('reading', null, source, {fromLibrary:true});
  }

  function refreshReadingCover() {
    refreshNavReading();
    const book = importedReading();
    const reading = find('.reading', libraryContent);
    const picture = find('[data-current-image]', reading);
    const label = find('.reading-title', reading);
    const [chapter, progress] = find('.progress-label', reading).children;
    const track = find('span', find('.track', reading));
    const author = find('[data-current-author]', reading);
    const series = find('[data-current-series]', reading);
    find('[data-current-reading]', libraryContent).hidden = !book || scope !== 'home' || Boolean(search.value.trim());
    series.textContent = [book?.saga, book?.volume && `Tome ${String(book.volume).replace('.', ',')}`].filter(Boolean).join(' · ');
    series.hidden = !series.textContent;
    label.textContent = book?.title || 'Aucune lecture en cours';
    author.textContent = book?.author || '';
    author.hidden = !author.textContent;
    const position = book?.readingPosition;
    const pageNumber = position?.page ?? (position?.unit === 'page' ? position.value : null);
    const chapterNumber = position?.chapter ?? (Number.isFinite(position?.percent) ? null
      : book?.chapter || (position?.unit === 'chapter' && position.value) || 1);
    chapter.textContent = book ? pageNumber ? `Page ${pageNumber}` : chapterNumber ? `Chapitre ${chapterNumber}` : '' : '';
    chapter.hidden = !chapter.textContent;
    progress.textContent = book ? `${book.progress || 0} %` : '';
    track.style.width = `${book?.progress || 0}%`;
    find('.reading-progress', reading).hidden = !book;
    const cover = book?.coverData;
    picture.hidden = !cover;
    if (cover) setCover(picture, cover);
    else picture.removeAttribute('src');
    find('[data-cover-empty]', reading).hidden = Boolean(cover);
    reading.disabled = !book;
    reading.setAttribute('aria-label', book ? [`Reprendre ${book.title}`,chapter.textContent,progress.textContent].filter(Boolean).join(', ') : label.textContent);
  }

  /* Accueil d'ouverture : ma pile, la suite des sagas, lus récemment, pastille du livre en cours. */
  const accueil = find('[data-accueil]');
  const accPill = find('[data-acc-pill]');
  const ACC_MAX = 5;
  const accVolume = book => Number(String(book.volume ?? '').replace(',', '.'));
  const accAddedRank = book => {
    if (book.addedAt) return book.addedAt;
    const index = books.indexOf(book);
    return index < 0 ? 0 : -index;
  };
  function accFinishedAt(book) {
    // Relecture en cours : la dernière fois qu'elle l'a fini.
    if (isReread(book)) return Math.max(0, ...book.readingHistory.map(reading => reading ? accFinishedAt({readingEnd: reading.readingEnd, finishedAt: reading.finishedAt}) : 0));
    const end = book.readingEnd;
    if (end?.year) return new Date(Number(end.year), Number(end.month || 12) - 1, Number(end.day || 1)).getTime();
    return book.finishedAt || (!book.finishDateUnknown && book.status === 'Terminé' ? book.updatedAt || 0 : 0);
  }
  function accAgo(time) {
    const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
    if (days === 0) return 'aujourd’hui';
    if (days === 1) return 'hier';
    if (days < 7) return `il y a ${days} jours`;
    if (days < 30) {
      const weeks = Math.round(days / 7);
      return `il y a ${weeks} semaine${weeks > 1 ? 's' : ''}`;
    }
    const months = Math.round(days / 30);
    if (months < 12) return `il y a ${months} mois`;
    // Entre 345 et 364 jours, l'arrondi donnait « il y a 0 an ».
    const years = Math.max(1, Math.floor(days / 365));
    return `il y a ${years} an${years > 1 ? 's' : ''}`;
  }
  function accSagaDecision(read) {
    let newest=-Infinity, answer='';
    for (const book of read) {
      const value=book.readingSheet?.answers?.saga;
      if (!value) continue;
      const date=accFinishedAt(book);
      if (date>=newest) {newest=date;answer=value;}
    }
    return answer;
  }
  /* Pour chaque saga commencée (au moins un tome lu), le tome suivant déjà présent dans la bibliothèque. */
  function accNextVolumes() {
    const groups = new Map();
    for (const book of books) {
      const saga = sagaGroup(book);
      // Un chapitre en scan n'est pas un tome : il suit les tomes, plus bas.
      if (!saga || isScanChapter(book) || (!Number.isFinite(accVolume(book)) && sagaPlace(book) === 'tome' && !isSagaOrigin(book))) continue;
      // « Éphémère » et « Ephémère » sont la même saga.
      const id = key(saga);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(book);
    }
    // Chapitres en scan (choix de la lectrice, 20 déc.) : après les tomes, le chapitre en cours ou le prochain à lire.
    const scans = new Map();
    for (const book of books) {
      if (!isScanChapter(book) || !(book.saga || '').trim()) continue;
      const id = key(book.saga.trim());
      if (!scans.has(id)) scans.set(id, []);
      scans.get(id).push(book);
    }
    for (const [id, list] of scans) {
      list.sort((a, b) => Number(a.scanChapter) - Number(b.scanChapter));
      // Une série faite seulement de chapitres a aussi sa suite.
      if (!groups.has(id)) groups.set(id, []);
    }
    const next = [];
    for (const [id, group] of groups) {
      // Le livre suivant dans le meilleur ordre de lecture (préquelles, tomes intermédiaires et nouvelles compris).
      const order = sagaReadingOrder(group, releaseWatch.lookup);
      const sorted = order.sorted();
      const read = sorted.filter(book => book.status === 'Terminé' || isReread(book));
      const decision=accSagaDecision(read);
      const chapters = scans.get(id) || [];
      const readChapters = chapters.filter(book => book.status === 'Terminé');
      if (!read.length && !readChapters.length || decision==='Non') continue;
      const lastRead = read.length ? Math.max(...read.map(order.key)) : Infinity;
      // Un tome commencé reste dans la rangée, marqué « En cours » ; sinon, le tome suivant.
      // Un tome qu'elle relit n'en prend pas la place : la rangée propose toujours celui qu'elle n'a pas lu.
      const reading = sorted.find(book => book.status === 'En cours' && !isReread(book)) || chapters.find(book => book.status === 'En cours');
      // Après les tomes : le chapitre qui suit le dernier lu, sinon le premier pas encore lu.
      const waiting = chapters.filter(book => book.status !== 'Terminé');
      const reached = Math.max(0, ...readChapters.map(book => Number(book.scanChapter)));
      const candidate = reading || sorted.find(book => order.key(book) > lastRead && book.status !== 'Terminé' && !isReread(book))
        || waiting.find(book => Number(book.scanChapter) > reached) || waiting[0];
      if (!candidate) continue;
      // Tome 1 lu, tome 6 dans la pile : la rangée montre le tome 2 déjà paru (accToBuy), pas le 6.
      if (!reading && !isScanChapter(candidate) && sagaPlace(candidate) === 'tome'
        && accSkipped(candidate.saga, Math.max(...read.map(accVolume).filter(Number.isFinite), 0), accVolume(candidate))) continue;
      const total = accTotal(candidate.saga, group);
      next.push({book: candidate, reading: Boolean(reading), preferred: decision==='Oui', readVolumes:new Set(read.map(accVolume).filter(Number.isFinite)), total,
        chaptersLeft: isScanChapter(candidate) ? waiting.length : 0, readAt: Math.max(...[...read, ...readChapters].map(accFinishedAt))});
    }
    return next.sort((a, b) => b.readAt - a.readAt);
  }
  // Le premier tome paru, absent de la bibliothèque, entre le dernier lu et le prochain qu'elle a.
  function accSkipped(saga, lastRead, owned) {
    const today = EbookReleases.today();
    return sagaFound(saga).filter(book => {
      const volume = accVolume(book), date = BookMetadata.publicationDate(book.publicationDate);
      return String(book.volume ?? '') !== '' && Number.isInteger(volume) && volume > lastRead && volume < owned && date.length === 10 && date <= today;
    }).sort((a, b) => accVolume(a) - accVolume(b))[0];
  }
  // Nombre de tomes d'une saga : ceux annoncés mais pas encore parus ne comptent pas.
  function accTotal(saga, group) {
    let total = Math.ceil(Math.max(0, ...[...group, ...sagaFound(saga)].filter(book => String(book.volume ?? '') !== '').map(accVolume).filter(Number.isFinite),
      ...group.map(book => Number(book.seriesTotal) || 0)));
    while (total > 0 && releaseWatch.awaited(saga, total)) total--;
    return total;
  }
  function accCard(book, {label, sub, volumeLabel, extra, heart, homeCover, priority, stars, open} = {}) {
    const card = el('button', 'acc-card cursor-interaction');
    card.type = 'button';
    card.setAttribute('role', 'listitem');
    card.dataset.book = book.id;
    const score = stars ? Math.max(0, Math.min(5, Number(book.rating) || 0)) : 0;
    card.setAttribute('aria-label', [label || book.title, score && `noté ${String(score).replace('.', ',')} sur 5`, volumeLabel || sub, priority && 'en priorité'].filter(Boolean).join(', '));
    const cover = el('span', 'acc-cover');
    cover.append(catalogueCover(book));
    if (volumeLabel) cover.append(el('span', 'acc-band', volumeLabel));
    // Pile à lire : une petite étoile sur les livres « En priorité ».
    if (priority) {
      const star = el('span', 'acc-prio', '✦');
      star.setAttribute('aria-hidden', 'true');
      cover.append(star);
    }
    if (heart) {
      const mark = el('span', 'acc-heart');
      mark.innerHTML = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.6 28C12.8 22.1 3.2 15.6 3.2 9.8c0-6.7 8.2-8.5 12.4.9C17.9.9 28.1.6 28.1 8.2c0 6.1-7.4 13.1-15.7 20.1"/></svg>';
      mark.setAttribute('aria-hidden', 'true');
      cover.append(mark);
    }
    card.append(cover, el('b', 'acc-name', label || book.title));
    // Lus récemment : la note en étoiles (les mêmes que dans « Fin de lecture »), sous le titre.
    if (score) {
      const row = el('span', 'acc-stars');
      row.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 5; index++) {
        const star = el('i');
        const fill = score - index;
        star.dataset.fill = fill >= 1 ? 'full' : fill >= .5 ? 'half' : 'empty';
        row.append(star);
      }
      card.append(row);
    }
    if (sub) card.append(el('small', 'acc-sub', sub));
    if (extra) card.append(extra);
    if (homeCover) {
      card.removeAttribute('role');
      bindBookGesture(card, () => book);
    } else {
      card.addEventListener('click', () => openSecondary('book', open || book, card, {fromLibrary:true}));
    }
    return card;
  }
  // Lus récemment : une seule carte par série de manga (choix de la lectrice, 17 déc.) : couverture du dernier tome lu,
  // « T. 1 à 31 » sur le bandeau, « 31 tomes · il y a 4 jours » dessous ; elle ouvre la fiche de la série.
  function accSeriesCard({series, books: read}) {
    const volumeOf = book => Number(String(book.volume ?? '').replace(',', '.'));
    const numbered = read.filter(book => Number.isFinite(volumeOf(book)) && volumeOf(book) > 0)
      .sort((a, b) => volumeOf(a) - volumeOf(b));
    const last = numbered.at(-1) || read[0];
    const numbers = [...new Set(numbered.map(volumeOf))];
    const text = value => String(value).replace('.', ',');
    const following = numbers.length > 1 && numbers.every(Number.isInteger) && numbers.at(-1) - numbers[0] === numbers.length - 1;
    // Chapitres en scan lus avec la série (choix de la lectrice, 20 déc.) : comptés à part, jamais comme des tomes.
    const scans = read.filter(isScanChapter).map(book => Number(book.scanChapter)).sort((a, b) => a - b);
    const band = !numbers.length ? (scans.length ? (scans.length > 1 ? `Ch. ${text(scans[0])} à ${text(scans.at(-1))}` : `Ch. ${text(scans[0])}`) : '')
      : numbers.length === 1 ? `T. ${text(numbers[0])}`
      : following ? `T. ${text(numbers[0])} à ${text(numbers.at(-1))}` : `Jusqu’au T. ${text(numbers.at(-1))}`;
    const tomesRead = read.length - scans.length;
    const count = [tomesRead ? `${tomesRead} tome${tomesRead > 1 ? 's' : ''}` : '', scans.length ? `${scans.length} chapitre${scans.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    const ago = accAgo(Math.max(...read.map(accFinishedAt)));
    const volumes = books.filter(book => isMangaBook(book) && key(sagaName(book)) === key(series));
    const entry = (() => { try { return globalThis.ElpMangaSerie?.seriesEntry?.(volumes, books) || null; } catch { return null; } })();
    const card = accCard(last, {label: series, volumeLabel: band, sub: read.length > 1 ? `${count} · ${ago}` : ago,
      heart: read.some(book => book.coupDeCoeur === true), stars: read.length === 1, open: entry || last});
    card.setAttribute('aria-label', [`Série ${series}`, band.replace('T.', 'tomes').replace('Jusqu’au tomes', 'jusqu’au tome').replace('Ch.', 'chapitres'), read.length > 1 ? `${count} lus` : '', ago].filter(Boolean).join(', '));
    return card;
  }

  // Commencer un livre : statut « En cours », date du jour, puis la liseuse (avec fichier) ou la fiche
  async function accStartBook(book, before) {
    if (canOpenBookReader(book)) {
      before?.();
      openSecondary('book', book, search, {fromLibrary:true, read:true});
      return true;
    }
    try { Object.assign(book, await storage.patchBook(book.id, readingStatusChange(book,'En cours'))); }
    catch { showStorageError(); return false; }
    before?.();
    renderContent();
    announce(`${book.title} · Lecture commencée.`);
    openSecondary('book', book, search, {fromLibrary:true});
    return true;
  }

  // Mes succès : badges et défis calculés depuis la bibliothèque (page dans Bilans, pastille près du prénom).
  // La petite fête passe par check() : après l'ouverture, puis après chaque livre enregistré.
  let succesApi = null;
  const succesChip = find('[data-sx-chip]', sidebar);
  // Un souci dans le calcul des succès ne doit jamais bloquer le reste de l'app.
  function refreshSuccesAccess() {
    if (!succesApi) return;
    try {
      const {won, total} = succesApi.summary();
      find('[data-sx-chip-count]', succesChip).textContent = String(won);
      succesChip.setAttribute('aria-label', `Mes succès : ${won} ${won > 1 ? 'badges' : 'badge'} sur ${total}`);
      succesChip.hidden = false;
    } catch { succesChip.hidden = true; }
  }
  function succesChanged() {
    if (!succesApi) return;
    refreshSuccesAccess();
    try {
      if (!other.hidden && other.dataset.view === 'balances' && balancesApi?.view === 'succes') balancesApi.refresh();
      succesApi.check();
    } catch {}
  }
  // Chaque livre enregistré, changé ou retiré : la pastille se met à jour et les nouveaux badges sont fêtés.
  for (const method of ['putBook', 'patchBook', 'removeBook', 'removeSelection']) {
    const stored = storage[method].bind(storage);
    storage[method] = async (...args) => {
      const result = await stored(...args);
      // Une page tournée ne change aucun badge.
      const pageOnly = method === 'patchBook' && Object.keys(args[1] || {}).every(name => ['readingPosition', 'lastReadingAt', 'progress', 'chapter', 'audio'].includes(name));
      if (!pageOnly) setTimeout(succesChanged, 0);
      return result;
    };
  }
  import('./succes.js?v=ecoutes-1').then(module => {
    succesApi = module.createSucces({
      root, books: () => withoutChapters(books), cover: catalogueCover, prefs: globalThis.ElpSharedPreferences,
      // Un livre ouvert depuis Mes succès revient à Mes succès, comme depuis les bilans.
      openBook: book => {
        const fromBalances = !other.hidden && other.dataset.view === 'balances';
        if (fromBalances) balancesReturn = {top: window.scrollY, focusId: ''};
        openSecondary('book', book, fromBalances ? sidebarToggle : search, {fromLibrary: true});
      },
      openPage: () => find('[data-sb-key="balances:succes"]', sidebar)?.click(),
      quiet: () => !other.hidden && other.dataset.view === 'add',
      // Romans | Mangas : le même choix que dans Ma bibliothèque et les bilans.
      kind: () => libraryKind, isManga: isMangaBook, discoveries: releaseWatch.discoveries,
      setKind: next => { libraryKind = next === 'mangas' ? 'mangas' : 'romans'; try { localStorage.setItem(libraryKindStore, libraryKind); } catch {} },
    });
    refreshSuccesAccess();
    if (!other.hidden && other.dataset.view === 'balances') balancesApi?.refresh();
    succesApi.check();
  }).catch(() => { succesApi = null; });

  // « Quel sera mon prochain livre ? » : le bouton s'agrandit et devient le quiz.
  const accDice = find('[data-acc-dice]');
  // Le dé ne bouge que lorsqu'il est à l'écran.
  if (accDice && globalThis.IntersectionObserver) new IntersectionObserver(([entry]) => accDice.toggleAttribute('data-away', !entry.isIntersecting)).observe(accDice);
  let questionnaire = null, quizCode = null;
  const loadQuiz = () => quizCode ||= import('./questionnaire.js?v=voix-2').catch(error => { quizCode = null; throw error; });
  // Dès que le doigt se pose : le code et les deux polices arrivent pendant que le doigt se lève.
  accDice?.addEventListener('pointerdown', () => {
    loadQuiz().catch(() => {});
    for (const font of ['40px "Quiz Instrument"', '20px "Quiz Sans"']) document.fonts?.load(font).catch(() => {});
  }, {passive: true});
  accDice?.addEventListener('click', async () => {
    try {
      if (!questionnaire) {
        const module = await loadQuiz();
        questionnaire = module.mountQuestionnaire({
          host: root,
          books: () => books,
          cover: catalogueCover,
          openBook: book => openSecondary('book', book, search, {fromLibrary: true}),
          startBook: book => accStartBook(book),
          onPick: (book, random) => succesApi?.recordQuiz([book.id], random),
          // refresh : la priorité changée depuis la fin du quiz se voit tout de suite sur l'Accueil.
          async saveBook(updated, refresh = false) {
            const stamped = {...updated, updatedAt: Date.now()};
            await storage.putBook(stamped);
            const target = books.find(item => item.id === stamped.id);
            if (target) Object.assign(target, stamped);
            if (refresh) renderResults();
          },
        });
      }
      questionnaire.open(accDice);
    } catch {
      showStorageError();
    }
  });

  function accMore(count, noun, target) {
    const card = el('button', 'acc-card acc-more cursor-interaction');
    card.type = 'button';
    card.setAttribute('role', 'listitem');
    const box = el('span', 'acc-cover');
    box.append(el('span', 'acc-more-count', `+${count}`), el('small', '', noun));
    card.append(box, el('b', 'acc-name', target.label));
    card.addEventListener('click', target.open);
    return card;
  }
  function publicationRank(book) {
    const date = book.publicationDate || book.publishedDate || book.releaseDate || book.release_date;
    return date ? Date.parse(date) || 0 : 0;
  }
  function enableCarousel(track) {
    let timer, held = false;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    function schedule() {
      clearTimeout(timer);
      if (document.hidden || held || motion.matches || !track.getClientRects().length || track.scrollWidth <= track.clientWidth + 2) return;
      timer = setTimeout(() => {
        const [first, next] = track.children;
        if (next && !track.matches(':focus-within') && !root.querySelector('dialog[open]')) {
          const end = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
          track.scrollTo({left:end ? 0 : track.scrollLeft + next.offsetLeft - first.offsetLeft, behavior:'smooth'});
        }
        schedule();
      }, 4000);
    }
    new ResizeObserver(schedule).observe(track);
    track.addEventListener('pointerdown', () => { held = true; clearTimeout(timer); });
    for (const name of ['pointerup','pointercancel']) window.addEventListener(name, () => {
      if (held) { held = false; schedule(); }
    });
    track.addEventListener('scroll', schedule, {passive:true});
    track.addEventListener('focusout', schedule);
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', schedule);
    return schedule;
  }
  const libraryCarousel = find('[data-library-carousel]');
  const carouselTrack = find('[data-acc-track]', libraryCarousel);
  const carouselOpen = find('[data-library-carousel-open]');
  const scheduleLibraryCarousel = enableCarousel(carouselTrack);
  let carouselDrag;

  carouselTrack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || carouselTrack.scrollWidth <= carouselTrack.clientWidth) return;
    carouselDrag = {id: event.pointerId, x: event.clientX, y: event.clientY, left: carouselTrack.scrollLeft};
  });
  carouselTrack.addEventListener('pointermove', event => {
    if (carouselDrag?.id !== event.pointerId) return;
    const delta = event.clientX - carouselDrag.x;
    if (!carouselTrack.hasPointerCapture(event.pointerId)) {
      if (Math.abs(delta) <= 10 || Math.abs(delta) <= Math.abs(event.clientY - carouselDrag.y)) return;
      carouselTrack.setPointerCapture(event.pointerId);
      carouselTrack.dataset.dragging = '';
    }
    carouselTrack.scrollLeft = carouselDrag.left - delta;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(type, event => {
      if (carouselDrag?.id !== event.pointerId || (type === 'lostpointercapture' && event.target !== carouselTrack)) return;
      carouselDrag = undefined;
      delete carouselTrack.dataset.dragging;
    });
  }
  carouselTrack.addEventListener('dragstart', event => event.preventDefault());
  const carouselTitle = find('[data-carousel-title]', carouselOpen);
  const galleryBack = find('[data-library-gallery-back]');
  const carouselArt = all('[data-carousel-art]', carouselOpen);
  const libraryCarouselViews = {pile: 'priority', finished: 'read-favorites'};
  // Page ouverte par le menu, sans passer par le carrousel : le retour va à « Ma pile à lire ».
  let carouselReturn = {tab: 'pile', mode: 'books', favorite: false, top: 0};

  function carouselBooks(view) {
    const rank = view === 'priority' ? accAddedRank : accFinishedAt;
    return books.filter(book => inLibraryKind(book) && libraryLists[view].includes(book)).sort((a, b) => rank(b) - rank(a));
  }

  function renderLibraryCarousel(view) {
    const items = view ? carouselBooks(view) : [];
    libraryCarousel.hidden = !items.length;
    if (!items.length) {
      scheduleLibraryCarousel();
      return;
    }
    const same = libraryCarousel.dataset.view === view;
    const previous = same ? carouselTrack.scrollLeft : 0;
    libraryCarousel.dataset.view = view;
    const title = libraryLists[view].title;
    carouselTitle.textContent = title;
    carouselTrack.setAttribute('aria-label', view === 'priority' ? 'Livres à lire en priorité' : title);
    for (const art of carouselArt) art.toggleAttribute('hidden', art.dataset.carouselArt !== view);
    carouselTrack.replaceChildren(...items.map(book => {
      const tile = el('li');
      const cover = catalogueBookLink(book, 'elp-book-main', book.title);
      cover.id = `carousel-cover-${book.id}`;
      cover.append(catalogueCover(book), el('span', '', book.title));
      tile.append(cover);
      return tile;
    }));
    refreshIcons();
    if (same) carouselTrack.scrollLeft = previous;
    // Mesurer ici ferait calculer la page deux fois : la position se remet à l'image d'après, avant qu'elle s'affiche.
    requestAnimationFrame(() => {
      if (!same) carouselTrack.scrollLeft = 0;
      scheduleLibraryCarousel();
    });
  }

  function renderCoverGallery() {
    const items = carouselBooks(scope);
    catalogueEmptyList.hidden = true;
    catalogueFavoritesEmpty.hidden = true;
    catalogueNoResults.hidden = true;
    saveCatalogueFilter.hidden = true;
    catalogueFilterNotice.hidden = true;
    catalogueOutput.hidden = false;
    if (!items.length) {
      catalogueOutput.replaceChildren(el('p', 'catalogue-empty', libraryLists[scope].empty));
      return;
    }
    const grid = el('ul', 'elp-mosaic');
    for (const book of items) {
      const tile = el('li', 'elp-tile');
      const link = catalogueBookLink(book, 'elp-book-main', book.title);
      link.append(catalogueCover(book));
      tile.append(link);
      grid.append(tile);
    }
    catalogueOutput.replaceChildren(grid);
    refreshIcons();
  }

  carouselOpen.addEventListener('click', () => {
    carouselReturn = {tab: scope, mode: libraryDisplayMode(), favorite: favoritesOnly, top: window.scrollY};
    openCatalogue(libraryCarouselViews[scope]);
  });

  const homeCarousels = new Map(['pile','sagas','bientot'].map(name => [
    name, enableCarousel(find(`[data-acc-row="${name}"] [data-acc-track]`, accueil))
  ]));
  function accFill(name, items, total, moreTarget, noun) {
    const row = find(`[data-acc-row="${name}"]`, accueil);
    row.hidden = items.length === 0;
    if (row.hidden) return;
    find('[data-acc-count]', row).textContent = (name === 'bientot' || name === 'lus') ? countLabel(total) : String(total);
    const track = find('[data-acc-track]', row);
    if (homeCarousels.has(name)) {
      find('[data-acc-count]',row).textContent = name === 'sagas' ? total + (total > 1 ? ' sagas' : ' saga') : countLabel(total);
      const previous = track.scrollLeft;
      track.replaceChildren(...items);
      if (moreTarget?.rest > 0) track.append(accMore(moreTarget.rest, noun(moreTarget.rest), moreTarget));
      track.scrollLeft = previous;
      homeCarousels.get(name)();
      return;
    }
    const cards = items.slice(0, ACC_MAX);
    // Lus récemment : une carte de série vaut plusieurs livres, le reste se compte en livres.
    const remaining = moreTarget?.remaining ? moreTarget.remaining(cards.length) : total - cards.length;
    if (remaining > 0 && moreTarget) cards.push(accMore(remaining, noun(remaining), moreTarget));
    track.replaceChildren(...cards);
    track.scrollLeft = 0;
  }
  const accOpenList = view => () => leaveHome(() => openCatalogue(view));
  // « 5 lus sur 6 », en mauve doux sous le nom (choix de la lectrice le 27 décembre, à la place des traits).
  // Le tome 0 et les hors-série (2,5) ne comptent pas : le total ne les compte pas non plus.
  function sagaProgress(readVolumes, total) {
    const read = [...readVolumes].filter(volume => Number.isInteger(volume) && volume > 0 && volume <= total).length;
    return total > 0 && read ? el('span', 'acc-read', `${read}\u00a0lu${read > 1 ? 's' : ''} sur\u00a0${total}`) : null;
  }
  // Série suivie en chapitres : leur total n'est pas connu, on dit ce qu'il reste à lire.
  const chaptersToRead = left => el('span', 'acc-read', `${left}\u00a0chapitre${left > 1 ? 's' : ''} à\u00a0lire`);

  /* ---------- Tomes à découvrir : la veille de Découverte (ebooks en français) remplace Hardcover ---------- */
  try { localStorage.removeItem('elp-parutions'); } catch {}
  function sagaFound(saga) {
    const id = key(String(saga || ''));
    if (!id) return [];
    return releaseWatch.discoveries().filter(book => book.saga && key(book.saga) === id);
  }
  function accSagaGroups() {
    const groups = new Map();
    for (const book of books) {
      const saga = (book.saga || '').trim();
      if (!saga) continue;
      const id = key(saga);
      if (!groups.has(id)) groups.set(id, {name: saga, author: book.author || '', books: []});
      groups.get(id).books.push(book);
    }
    return [...groups.values()];
  }
  // « 13 janv. », « 1er sept. » : la date courte des prochaines sorties, pour le bandeau sur téléphone.
  const releaseDayFormat = new Intl.DateTimeFormat('fr-FR', {day: 'numeric', month: 'short', timeZone: 'UTC'});
  function releaseDayLabel(date) {
    const day = new Date(`${date}T00:00:00Z`);
    return isNaN(day) ? '' : releaseDayFormat.format(day).replace(/^1 /, '1er ');
  }
  function remoteCard({label, sub, volumeLabel, image, extra, onAdd, onOpen, releaseDays, releaseDate, coverBook}) {
    const card = el('div', 'acc-card acc-remote');
    card.setAttribute('role', 'listitem');
    const cover = el('span', 'acc-cover');
    if (coverBook) cover.append(coverWaits.home(coverBook, image));
    else if (image) {
      const img = el('img', 'elp-cover');
      setCover(img, image); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.replaceWith(Object.assign(el('span', 'elp-cover elp-cover-placeholder'), {textContent: ''})));
      cover.append(img);
    } else cover.append(el('span', 'elp-cover elp-cover-placeholder acc-remote-title', label));
    if (volumeLabel) cover.append(el('span', 'acc-band', volumeLabel));
    if (releaseDays !== undefined) {
      if (releaseDays >= 0) {
        cover.classList.add('is-soon');
        const text = releaseDays === 0 ? 'Sort aujourd’hui' : releaseDays === 1 ? 'Sort demain' : `Sort dans ${releaseDays} jours`;
        const band = el('span', 'acc-band');
        const day = releaseDays > 1 && releaseDate ? releaseDayLabel(releaseDate) : '';
        // Tablette : le compte à rebours ; téléphone : la date, qui tient sur une ligne.
        if (day) band.append(el('span', 'acc-band-long', text), el('span', 'acc-band-short', `Sort le ${day}`));
        else band.textContent = text;
        cover.append(band);
      } else {
        // Déjà paru (il reste une semaine dans la rangée) : vraies couleurs et bandeau « Disponible ».
        cover.append(el('span', 'acc-band', 'Disponible'));
      }
    }
    if (onOpen) {
      const hit = el('button','acc-remote-open cursor-interaction');
      hit.type = 'button';
      hit.setAttribute('aria-label',[label, volumeLabel || sub].filter(Boolean).join(', '));
      bindPressGesture(hit, read => onOpen(read, hit));
      cover.append(hit);
    }
    if (onAdd) {
      const plus = el('button', 'acc-plus cursor-interaction');
      plus.type = 'button';
      plus.setAttribute('aria-label', `Ajouter ${label}${sub ? `, ${sub}` : ''} à ma pile`);
      plus.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      plus.addEventListener('click', () => { plus.disabled = true; onAdd().finally(() => { plus.disabled = false; }); });
      cover.append(plus);
    }
    card.append(cover, el('b', 'acc-name', label));
    if (sub) card.append(el('small', 'acc-sub', sub));
    if (extra) card.append(extra);
    return card;
  }
  // Tomes déjà sortis en ebook français des sagas commencées, qu'elle n'a pas encore (trouvés par la veille).
  function accToBuy() {
    const today = EbookReleases.today();
    const out = [];
    for (const group of accSagaGroups()) {
      const read = group.books.filter(book => book.status === 'Terminé' || isReread(book));
      const decision=accSagaDecision(read);
      if (!read.length || decision==='Non' || group.books.some(book => book.status === 'En cours' && !isReread(book))) continue;
      const lastRead = Math.max(...read.map(accVolume).filter(Number.isFinite), 0);
      const owned = new Set(group.books.map(accVolume).filter(Number.isFinite));
      const mine = Math.min(...[...owned].filter(volume => volume > lastRead)); // le tome suivant qu'elle a déjà
      const found = sagaFound(group.name).filter(book => Number.isFinite(accVolume(book)) && String(book.volume ?? '') !== '');
      const next = Number.isFinite(mine) ? accSkipped(group.name, lastRead, mine)
        : found.filter(book => accVolume(book) > lastRead).sort((a, b) => accVolume(a) - accVolume(b))[0];
      if (!next) continue;
      const date = BookMetadata.publicationDate(next.publicationDate);
      if (date.length !== 10 || date > today) continue; // pas encore sorti : il ira dans « Les prochaines sorties »
      const status = sagaProgress(new Set(read.map(accVolume)), accTotal(group.name, group.books));
      const sub = 'Tome ' + String(next.volume).replace('.', ',');
      out.push({readAt: Math.max(...read.map(accFinishedAt)), preferred: decision==='Oui', card: remoteCard({
        label:group.name, volumeLabel:sub, image:next.coverData, extra:status, coverBook:next,
        onOpen(read, anchor) { discoveryPage.openBook(next, anchor); },
      })});
    }
    return out;
  }
  function accSoon() {
    // Même fiche rapide que dans Découverte : résumé, tomes, suivre l'auteur, ajouter l'EPUB.
    const found = new Map(releaseWatch.discoveries().map(book => [book.id, book]));
    const releaseKey = item => [item.title, item.author].map(value => String(value || '').trim().toLocaleLowerCase('fr')).join('|');
    const feed = releaseWatch.feed().map(item => {
      const book = found.get(releaseKey(item));
      return {item, book, name: EbookReleases.displayTitle(item.title, book?.saga || item.saga)};
    });
    return feed.map(({item, book, name}) => {
      // Deux tomes d'une même série annoncés ensemble gardent leur numéro, sinon rien ne les distingue.
      const twin = feed.filter(other => other.name === name).length > 1 && String(book?.volume ?? '') !== '';
      const label = twin ? `${name}, tome ${String(book.volume).replace('.', ',')}` : name;
      const card = remoteCard({label, sub:item.author, image:item.image, releaseDays:item.days, releaseDate:item.date, coverBook:book});
      const trigger = button('', 'release-trigger', () => { if (book) discoveryPage.openBook(book, trigger); });
      trigger.setAttribute('aria-label', label);
      trigger.setAttribute('aria-haspopup', 'dialog');
      card.classList.add('release-card');
      card.append(trigger);
      return card;
    });
  }

  // « Mon année de lecture » (16-19 décembre 2026) : un médaillon en haut de l'Accueil, du 1er décembre au 15 janvier
  // (en janvier, c'est l'année d'avant), seulement s'il y a des livres lus cette année-là. Elle revient seule chaque année.
  // L'histoire, ses dessins et ses polices ne se chargent qu'en l'ouvrant.
  const ANNEE_V = 'lot-5';
  const anneeBanner = find('[data-annee-banner]');
  let anneeCalc = null, anneeLoading = null, anneeMemo = {key: '', recap: null}, anneeOpening = false, anneeAsked = false;
  const anneeYear = now => now.getMonth() === 11 ? now.getFullYear() : now.getMonth() === 0 && now.getDate() <= 15 ? now.getFullYear() - 1 : 0;
  const anneeLoad = () => anneeLoading ||= import(`./annee-lecture.js?v=${ANNEE_V}`).then(module => (anneeCalc = module));
  const anneeSaga = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function anneeRecap(year, now) {
    const key = `${year}|${now.toDateString()}|${books.length}|${books.reduce((sum, book) => sum + (Number(book.updatedAt) || 0), 0)}`;
    if (anneeMemo.key !== key) {
      let recap = null;
      try { recap = anneeCalc.yearRecap(withoutChapters(books), {year, isManga: isMangaBook, today: now}); } catch { recap = null; }
      anneeMemo = {key, recap};
    }
    return anneeMemo.recap;
  }
  function renderAnnee(show) {
    const now = new Date(), year = show ? anneeYear(now) : 0;
    if (!year) { anneeBanner.hidden = true; return; }
    if (!anneeCalc) {
      anneeBanner.hidden = true;
      anneeLoad().then(() => { if (!accueil.hidden) renderAnnee(true); }).catch(() => {});
      return;
    }
    const recap = anneeRecap(year, now), total = recap?.mur?.total || 0;
    anneeBanner.hidden = !total;
    if (!total) return;
    // Un médaillon à côté de l'objectif (choix de la lectrice le 27 décembre) : l'année, puis « ton année »
    const read = `${total}\u00a0livre${total > 1 ? 's' : ''} lu${total > 1 ? 's' : ''}`;
    find('[data-annee-year]', anneeBanner).textContent = String(year);
    anneeBanner.setAttribute('aria-label', `Ouvrir ton année de lecture ${year}, ${read}`);
  }
  anneeBanner?.addEventListener('click', () => openAnnee());
  async function openAnnee() {
    const now = new Date(), year = anneeYear(now);
    if (!year || anneeOpening) return;
    anneeOpening = true;
    anneeBanner.setAttribute('aria-busy', 'true');
    try {
      const calc = anneeCalc || await anneeLoad();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      let found = [];
      try { found = releaseWatch.discoveries() || []; } catch { found = []; }
      // Une sortie annoncée dans la veille des parutions : la saga n'est pas terminée (même règle que Bilans)
      const soon = new Set(found.filter(item => item.saga && String(item.publicationDate || item.date || '') > todayKey).map(item => anneeSaga(item.saga)));
      const upcoming = id => soon.has(id);
      const completed = (name, author, total) => {
        const info = sagaChecks([{name, author}]).get(name);
        return Boolean(info?.completed && info.count > 0 && info.count <= total);
      };
      // Hardcover dit si une saga est finie : on lui demande les sagas de l'année pas encore connues (2,5 s au plus)
      const waitSagas = (() => {
        let list = [];
        try {
          const probe = calc.yearRecap(withoutChapters(books), {year, isManga: isMangaBook, upcoming, completed: () => true, today: now});
          list = [...probe.sagas, ...probe.mangas.finished].map(({name, author}) => ({name, author}));
        } catch { list = []; }
        if (!list.length || navigator.onLine === false || anneeAsked) return Promise.resolve();
        anneeAsked = true;
        return new Promise(done => { const known = sagaChecks(list, done, done); if (known.size >= list.length) done(); else setTimeout(done, 2500); });
      })();
      const [story, manga] = await Promise.all([
        import(`./annee-histoire.js?v=${ANNEE_V}`),
        import('./manga-serie.js?v=voix-2').catch(() => null),
        waitSagas,
      ]);
      // Le sceau d'une série de manga : celui de sa fiche manga d'abord, sinon ses genres
      const sealOf = book => {
        let label = null;
        try { label = manga?.mangaContext?.(book, books)?.seal?.[0] || null; } catch { label = null; }
        return (label && calc.SEALS.find(seal => seal[1] === label)) || calc.sealFromGenres(book);
      };
      let catalogue = null;
      try { catalogue = JSON.parse(find('[data-catalogue]').textContent); } catch { catalogue = null; }
      await story.openYear({
        books: withoutChapters(books), year, prefs: goalsOf(year), catalogue, name: PRENOM,
        theme: root.dataset.theme === 'dark' ? 'dark' : 'light', isManga: isMangaBook, upcoming, completed, sealOf,
        cover: book => book.coverData || null, today: now,
        onClose: () => { if (!anneeBanner.hidden) anneeBanner.focus({preventScroll: true}); },
      });
    } catch (error) {
      console.warn('Mon année de lecture', error);
      try { tagUi.toastIn(null)('Ton année ne s\u2019est pas ouverte. Réessaie dans un instant.'); } catch { announce('Ton année ne s\u2019est pas ouverte. Réessaie dans un instant.'); }
    } finally {
      anneeOpening = false;
      anneeBanner.removeAttribute('aria-busy');
    }
  }
  function renderAccueil(show) {
    renderAnnee(show);
    accDice.hidden = !show;
    accueil.hidden = !show;
    if (!show) return;
    const nextVolumes = accNextVolumes();
    // « En premier » d'abord, puis « Bientôt », puis le reste ; ensuite les parutions les plus récentes.
    const priority = book => ({'En premier': 0, 'Bientôt': 1})[book.readingPriority] ?? 2;
    const pile = books.filter(book => book.status === 'À lire' && !isScanChapter(book)).sort((a,b) =>
      priority(a) - priority(b) || publicationRank(b) - publicationRank(a) || accAddedRank(b) - accAddedRank(a));
    const sagaCards = nextVolumes.map(({book, reading, readVolumes, total, chaptersLeft, readAt, preferred}) => ({
      readAt, preferred,
      card: accCard(book, {
        homeCover:true, label:sagaGroup(book), volumeLabel:sagaPlaceLabel(book).replace(' ', ' '),
        sub:reading ? 'En cours' : '', extra:chaptersLeft ? chaptersToRead(chaptersLeft) : sagaProgress(readVolumes, total)
      })
    }));
    for (const item of accToBuy()) sagaCards.push(item);
    // Un livre déjà montré dans « La suite de tes sagas » laisse sa place dans la pile. L'étoile ne sert que si la rangée mélange les priorités.
    const inSagas = new Set(nextVolumes.map(item => item.book.id));
    const apart = pile.filter(book => !inSagas.has(book.id));
    const shown = (apart.length ? apart : pile).slice(0, 10);
    const first = book => book.readingPriority === 'En premier', mixed = shown.some(first) && !shown.every(first);
    accFill('pile', shown.map(book => accCard(book, {homeCover:true, priority: mixed && first(book)})), pile.length,
      {label: 'Tout voir', open: accOpenList('pile'), rest: pile.length - shown.length}, n => n === 1 ? 'autre livre' : 'autres livres');
    sagaCards.sort((a, b) => Number(b.preferred) - Number(a.preferred) || b.readAt - a.readAt);
    const sagaCount = new Set(books.filter(book => !isScanChapter(book) && sagaGroup(book)).map(book => key(sagaGroup(book)))).size;
    accFill('sagas', sagaCards.map(item => item.card), sagaCards.length,
      {label: 'Tout voir', open: accOpenList('sagas'), rest: sagaCount - sagaCards.length}, n => n === 1 ? 'autre saga' : 'autres sagas');
    const soonCards = accSoon();
    const releases = releaseWatch.discoveries().filter(book => book.categories?.has('upcoming')).length;
    accFill('bientot', soonCards, soonCards.length, {label: 'Tout voir', rest: releases - soonCards.length, open: () => leaveHome(() => {
      setScope('decouverte');
      discoveryPage.setTab('upcoming');
    })}, n => n === 1 ? 'autre sortie' : 'autres sorties');
    // Lus récemment : les 30 derniers jours, pour que la rangée ne se vide pas en début de mois.
    const since = Date.now() - 30 * 86400000;
    const lus = books.filter(book => (book.status === 'Terminé' || isReread(book)) && accFinishedAt(book) >= since)
      .sort((a, b) => accFinishedAt(b) - accFinishedAt(a));
    // Les tomes d'une même série de manga se rangent sur une carte, à la date du dernier tome lu ; les romans restent un par un.
    const lusGroups = [], lusSeries = new Map();
    for (const book of lus) {
      const series = isMangaBook(book) ? sagaName(book) : '';
      if (!series) { lusGroups.push({books: [book]}); continue; }
      const id = key(series);
      if (!lusSeries.has(id)) { const group = {series, books: []}; lusSeries.set(id, group); lusGroups.push(group); }
      lusSeries.get(id).books.push(book);
    }
    const lusCards = lusGroups.map(group => group.series ? accSeriesCard(group)
      : accCard(group.books[0], {sub: accAgo(accFinishedAt(group.books[0])), heart: group.books[0].coupDeCoeur === true, stars: true}));
    const counted = list => list.filter(book => !isScanChapter(book)).length;
    accFill('lus', lusCards, counted(lus), {label: 'Tout voir', open: accOpenList('finished'),
      remaining: shown => lusGroups.slice(shown).reduce((sum, group) => sum + counted(group.books), 0)},
      n => n === 1 ? 'autre livre' : 'autres livres');
  }
  for (const more of all('[data-acc-more]')) {
    more.addEventListener('click', accOpenList({pile: 'pile', sagas: 'sagas', lus: 'finished'}[more.dataset.accMore]));
  }
  /* Pastille : ouverte en haut de page, réduite en rond quand on fait défiler vers le bas, rouverte en remontant tout en haut. */
  let accPillMini = false;
  function renderPill(show) {
    const book = show ? importedReading() : null;
    accPill.hidden = !book;
    globalThis.ElpEcouter?.refresh();
    if (!book) return;
    const cover = find('[data-acc-pill-cover]', accPill);
    cover.replaceChildren(catalogueCover(book));
    find('[data-acc-pill-title]', accPill).textContent = book.title;
    const progress = Math.max(0, Math.min(100, Number(book.progress) || 0));
    find('[data-acc-pill-sub]', accPill).textContent = [book.author, `${progress} %`].filter(Boolean).join(' · ');
    find('[data-acc-pill-bar]', accPill).style.width = `${progress}%`;
    find('[data-acc-ring]', accPill).setAttribute('stroke-dasharray', `${(2 * Math.PI * 17 * progress / 100).toFixed(1)} 999`);
    find('[data-acc-resume]', accPill).setAttribute('aria-label', `Reprendre ${book.title}, ${progress} %`);
    accPill.classList.toggle('mini', accPillMini);
  }
  // La carte se réduit quand on descend et redevient grande dès qu'on remonte un peu.
  let accPillLastY = window.scrollY;
  window.addEventListener('scroll', () => {
    if (accPill.hidden) return;
    const y = window.scrollY;
    const delta = y - accPillLastY;
    if (Math.abs(delta) < 8 && y > 4) return;
    accPillLastY = y;
    const mini = y > 40 && delta > 0;
    if (mini === accPillMini) return;
    accPillMini = mini;
    accPill.classList.toggle('mini', accPillMini);
  }, {passive: true});
  // La voix : la barre de l'accueil quand le livre a son audio, le petit rond ailleurs, la page d'écoute (ecouter.js).
  globalThis.ElpEcouter?.mount({
    root, cover: catalogueCover, current: () => importedReading(), canRead: canOpenBookReader,
    atHome: () => scope === 'home' && other.hidden && !search.value.trim() && books.length > 0,
    // Sous la liseuse, la page d'ajout ou la page d'écoute, rien ne suit : elles ont leurs propres boutons.
    covered: () => root.hasAttribute('data-book-reading') || root.hasAttribute('data-adding-book') || globalThis.ElpPageEcoute.shown,
    native: hidden => root.toggleAttribute('data-voix-barre', hidden),
    find: id => books.find(book => book.id === id),
    async patch(book, changes) { Object.assign(book, await storage.patchBook(book.id, changes)); return book; },
    sound: archive => storage.drive.sound(archive), relink: () => storage.drive.relink(), document: book => storage.getDocument(book.id),
    begin: (book, now) => readingStatusChange(book, 'En cours', now),
    read: book => openSecondary('book', book, null, {fromLibrary: true, read: true}),
    async finish(book) {
      if (book.status === 'Terminé') return false;
      Object.assign(book, await storage.patchBook(book.id, readingStatusChange(book, 'Terminé')));
      return true;
    },
    openFinish(book) { if (book && !root.hasAttribute('data-adding-book')) openSecondary('add', book, null, {fromLibrary: true, finishing: true}); },
    // La fiche et l'accueil suivent, sans redessiner la page qu'elle regarde ailleurs.
    saved(book) {
      if (!book) return;
      document.dispatchEvent(new CustomEvent('elp:audio', {detail: {id: book.id}}));
      refreshNavReading();
    },
  });
  const resumeReading = find('[data-acc-resume]', accPill);
  resumeReading.addEventListener('click', () => resumeCurrentBook(resumeReading));

  // Accueil : salutation, pile à lire et objectif annuel dans la barre.
  const PRENOM = 'Elisa';
  const accHello = find('[data-acc-hello]');
  const accGoal = find('[data-acc-goal]');
  function renderHello(show, now) {
    accHello.hidden = !show;
    if (!show) return;
    const hour = now.getHours();
    const evening = hour >= 18 || hour < 5;
    const title = find('[data-acc-hello-title]', accHello);
    const word = evening ? 'Bonsoir' : 'Bonjour';
    title.replaceChildren(el('span', 'acc-hello-initial', word[0]), `${word.slice(1)} ${PRENOM}`);
    title.setAttribute('aria-label', `${word} ${PRENOM}`);
    const moment = evening ? 'Belle soirée de lecture' : hour < 12 ? 'Belle matinée de lecture' : 'Bel après-midi de lecture';
    // Les livres finis ce mois-ci (la pile a déjà son compte juste en dessous, dans « Ma pile à lire »).
    // Un chapitre en scan n'est pas un livre : il ne compte pas ici (choix de la lectrice, 20 déc.).
    const month = books.filter(book => {
      if (book.status !== 'Terminé' && !isReread(book) || isScanChapter(book)) return false;
      const end = new Date(accFinishedAt(book));
      return end.getFullYear() === now.getFullYear() && end.getMonth() === now.getMonth();
    });
    const subtitle = find('[data-acc-hello-sub]', accHello);
    subtitle.replaceChildren(el('em', '', moment));
    // Téléphone : le moment sur la 1re ligne, le mois sur la 2e (le point est masqué en CSS).
    const line = el('span', 'acc-hello-pile');
    // Romans et tomes de mangas comptés à part, comme sur le médaillon (choix de la lectrice, 27 déc.).
    const tomes = month.filter(isMangaBook).length, romans = month.length - tomes;
    const part = (count, name) => el('strong', '', `${count}\u00a0${name}${count > 1 ? 's' : ''}`);
    if (month.length) line.append(...[romans && part(romans, 'roman'), romans && tomes && ' et ', tomes && part(tomes, 'tome')].filter(Boolean), ` lu${month.length > 1 ? 's' : ''} ce mois-ci`);
    else line.append('Pas encore de livre lu ce mois-ci');
    subtitle.append(el('span', 'acc-hello-sep', ' · '), line);
  }

  // Le médaillon (27 déc.) : l'objectif de l'année, romans d'un côté, tomes de mangas de l'autre (chacun a son objectif).
  // Le toucher change de côté ; il garde le dernier côté choisi. Une étoile quand l'objectif est atteint.
  const goalSideStore = 'elp-accueil-objectif';
  let goalSide = 'romans';
  try { if (localStorage.getItem(goalSideStore) === 'mangas') goalSide = 'mangas'; } catch {}
  let goalTurn = 0;
  const goalPart = name => find(`[data-acc-goal-${name}]`, accGoal);
  function renderAnnualGoal(now) {
    const year = now.getFullYear();
    const read = withoutChapters(books).filter(book => finishedInYear(book, year));
    const tomes = read.filter(isMangaBook).length;
    // Sans manga lu ni objectif manga, il n'y a qu'un côté : rien à toucher.
    const both = Boolean(tomes || annualMangaGoal);
    const mangas = both && goalSide === 'mangas';
    const count = mangas ? tomes : read.length - tomes;
    const goal = mangas ? annualMangaGoal : annualReadingGoal;
    const percent = goal ? Math.min(count / goal, 1) * 100 : 0;
    const unit = mangas ? (count > 1 ? 'tomes' : 'tome') : count > 1 ? 'romans' : 'roman';
    goalPart('count').textContent = count;
    goalPart('unit').textContent = unit;
    goalPart('ring').toggleAttribute('hidden', !percent);
    goalPart('ring').setAttribute('stroke-dasharray', percent < 100 ? `${percent} 200` : '101 200');
    accGoal.toggleAttribute('data-reached', percent >= 100);
    accGoal.toggleAttribute('data-long', count > 99);
    accGoal.dataset.side = mangas ? 'mangas' : 'romans';
    accGoal.disabled = !both;
    accGoal.setAttribute('aria-label', `Objectif de lecture ${year}, ${count} ${unit}${goal ? ` sur ${goal}` : ''}` +
      (both ? `. Voir les ${mangas ? 'romans' : 'mangas'}` : ''));
    accGoal.hidden = false;
    renderProfileYear(now);
  }
  // L'anneau se vide puis se redessine jusqu'au score de l'autre côté. Retoucher pendant ce temps repart tout de suite.
  accGoal.addEventListener('click', async () => {
    const turn = ++goalTurn;
    const ring = goalPart('ring'), text = goalPart('text'), star = goalPart('star');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = () => { for (const part of [ring, text, star]) for (const move of part.getAnimations()) move.cancel(); };
    const play = (part, frames, duration, easing, more) => part.animate(frames, {duration, easing, fill: 'both', ...more});
    const over = async move => { await move.finished.catch(() => {}); return turn === goalTurn; };
    stop();
    goalSide = accGoal.dataset.side === 'mangas' ? 'romans' : 'mangas';
    accGoal.dataset.side = goalSide;
    try { localStorage.setItem(goalSideStore, goalSide); } catch { /* Stockage local refusé par le navigateur. */ }
    const from = ring.getAttribute('stroke-dasharray');
    const leave = play(text, [{opacity: 1}, {opacity: 0}], 140, 'ease');
    if (!still) {
      play(star, [{opacity: 1}, {opacity: 0}], 140, 'ease');
      if (!await over(play(ring, [{strokeDasharray: from}, {strokeDasharray: '0 200'}], 200, 'ease-out'))) return;
    } else if (!await over(leave)) return;
    renderAnnualGoal(new Date());
    const enter = play(text, [{opacity: 0}, {opacity: 1}], 240, 'ease');
    if (still) { if (await over(enter)) stop(); return; }
    play(ring, [{strokeDasharray: '0 200'}, {strokeDasharray: ring.getAttribute('stroke-dasharray')}], 520, 'cubic-bezier(.77, 0, .175, 1)');
    if (await over(play(star, [{opacity: 0, transform: 'scale(.6)'}, {opacity: 1, transform: 'none'}], 220, 'cubic-bezier(.23, 1, .32, 1)', {delay: 420}))) stop();
  });

  // En-tête de la barre latérale : l'année de lecture sous le prénom, et la photo du profil.
  function renderProfileYear(now = new Date()) {
    const year = now.getFullYear();
    const count = books.filter(book => !isMangaBook(book) && finishedInYear(book, year)).length;
    const unit = count > 1 ? 'livres lus' : 'livre lu';
    const text = find('[data-profile-year-text]', sidebar);
    text.replaceChildren(el('strong', '', String(count)), `\u00a0${unit} sur\u00a0`, el('strong', '', String(annualReadingGoal)), ` en\u00a0${year}`);
    find('[data-profile-year-fill]', sidebar).style.inlineSize = `${Math.min(count / annualReadingGoal, 1) * 100}%`;
    find('[data-profile-year]', sidebar).setAttribute('aria-label', `${count} ${unit} sur ${annualReadingGoal} en ${year}, voir les bilans`);
  }
  const profileAvatar = find('[data-profile-avatar]', sidebar);
  const profileInput = find('[data-profile-photo-input]', sidebar);
  function showProfilePhoto(src) {
    if (!src) {
      profileAvatar.replaceChildren('E');
      delete profileAvatar.dataset.photo;
      queueMicrotask(() => settingsApi?.redraw());
      return;
    }
    const image = el('img');
    image.src = src;
    image.alt = '';
    profileAvatar.replaceChildren(image);
    profileAvatar.dataset.photo = '';
    queueMicrotask(() => settingsApi?.redraw());
  }
  const PHOTO_KEY = 'elp-profile-photo', PHOTO_SOURCE_KEY = 'elp-profile-photo-source';
  const storedPhoto = key => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
  const keepPhoto = (key, value) => { try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch {} };
  showProfilePhoto(storedPhoto(PHOTO_KEY));
  // '' : photo retirée sur un autre appareil ; null : aucune photo enregistrée.
  globalThis.ElpProfilePhoto?.load().then(src => {
    if (src === null || src === storedPhoto(PHOTO_KEY)) return;
    showProfilePhoto(src);
    keepPhoto(PHOTO_KEY, src);
    if (!src) keepPhoto(PHOTO_SOURCE_KEY, '');
  }).catch(() => {});

  // Fenêtre de recadrage : on déplace la photo au doigt, on zoome, puis Changer, Retirer ou Valider.
  const cropDialog = find('[data-photo-crop]');
  const cropFrame = find('[data-photo-crop-frame]', cropDialog);
  const cropImage = find('[data-photo-crop-image]', cropDialog);
  const cropZoom = find('[data-photo-crop-zoom]', cropDialog);
  const crop = {width: 0, height: 0, base: 1, zoom: 1, x: 0, y: 0, source: ''};
  const frameSize = () => cropFrame.clientWidth || 240;
  function placeCrop() {
    const size = frameSize();
    const scale = crop.base * crop.zoom;
    const width = crop.width * scale, height = crop.height * scale;
    crop.x = Math.min(0, Math.max(size - width, crop.x));
    crop.y = Math.min(0, Math.max(size - height, crop.y));
    cropImage.style.width = width + 'px';
    cropImage.style.height = height + 'px';
    cropImage.style.transform = `translate(${crop.x}px, ${crop.y}px)`;
  }
  function openCrop(source) {
    crop.source = source;
    cropImage.onload = () => {
      const size = frameSize();
      crop.width = cropImage.naturalWidth;
      crop.height = cropImage.naturalHeight;
      crop.base = size / Math.min(crop.width, crop.height);
      crop.zoom = 1;
      cropZoom.value = '1';
      crop.x = (size - crop.width * crop.base) / 2;
      crop.y = (size - crop.height * crop.base) / 2;
      placeCrop();
    };
    cropImage.src = source;
    find('[data-photo-crop-remove]', cropDialog).hidden = !storedPhoto(PHOTO_KEY);
    if (!cropDialog.open) cropDialog.showModal();
  }
  cropZoom.addEventListener('input', () => {
    const size = frameSize();
    const before = crop.base * crop.zoom;
    const centerX = (size / 2 - crop.x) / before, centerY = (size / 2 - crop.y) / before;
    crop.zoom = Number(cropZoom.value);
    const after = crop.base * crop.zoom;
    crop.x = size / 2 - centerX * after;
    crop.y = size / 2 - centerY * after;
    placeCrop();
  });
  let cropDrag = null;
  cropFrame.addEventListener('pointerdown', event => {
    cropDrag = {id: event.pointerId, x: event.clientX - crop.x, y: event.clientY - crop.y};
    cropFrame.setPointerCapture(event.pointerId);
  });
  cropFrame.addEventListener('pointermove', event => {
    if (cropDrag?.id !== event.pointerId) return;
    crop.x = event.clientX - cropDrag.x;
    crop.y = event.clientY - cropDrag.y;
    placeCrop();
  });
  const endDrag = event => { if (cropDrag?.id === event.pointerId) cropDrag = null; };
  cropFrame.addEventListener('pointerup', endDrag);
  cropFrame.addEventListener('pointercancel', endDrag);
  cropDialog.addEventListener('click', event => { if (event.target === cropDialog) cropDialog.close(); });
  find('[data-photo-crop-change]', cropDialog).addEventListener('click', () => profileInput.click());
  find('[data-photo-crop-remove]', cropDialog).addEventListener('click', async () => {
    cropDialog.close();
    showProfilePhoto('');
    keepPhoto(PHOTO_KEY, '');
    keepPhoto(PHOTO_SOURCE_KEY, '');
    try { await globalThis.ElpProfilePhoto?.remove(); } catch { showStorageError(new Error('La photo n’a pas pu être retirée partout.')); }
  });
  find('[data-photo-crop-save]', cropDialog).addEventListener('click', async () => {
    // Carré de 320 px : net sur tablette, léger à garder.
    const ratio = 320 / frameSize();
    const scale = crop.base * crop.zoom;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(cropImage, crop.x * ratio, crop.y * ratio, crop.width * scale * ratio, crop.height * scale * ratio);
    const src = canvas.toDataURL('image/webp', .9);
    cropDialog.close();
    showProfilePhoto(src);
    keepPhoto(PHOTO_KEY, src);
    keepPhoto(PHOTO_SOURCE_KEY, crop.source);
    try { await globalThis.ElpProfilePhoto?.save(src); } catch { showStorageError(new Error('La photo n’a pas pu être enregistrée.')); }
  });
  find('[data-profile-photo]', sidebar).addEventListener('click', () => {
    const source = storedPhoto(PHOTO_SOURCE_KEY) || storedPhoto(PHOTO_KEY);
    if (source) openCrop(source);
    else profileInput.click();
  });
  profileInput.addEventListener('change', async () => {
    const file = profileInput.files?.[0];
    profileInput.value = '';
    if (!file) return;
    try {
      // La photo d'origine est réduite à 1200 px pour pouvoir la recadrer plus tard.
      const bitmap = await createImageBitmap(file);
      const fit = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * fit);
      canvas.height = Math.round(bitmap.height * fit);
      const context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      openCrop(canvas.toDataURL('image/webp', .86));
    } catch {
      showStorageError(new Error('Cette photo n’a pas pu être ouverte.'));
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || scope !== 'home' || !other.hidden) return;
    const now = new Date();
    renderHello(!accHello.hidden, now);
    renderAnnualGoal(now);
  });

  // Réglages : ce que la page montre et ce que ses boutons font (reglages.js dessine).
  // La date de la version est écrite dans la page au moment de publier (scripts/offline.mjs).
  const APP_VERSION = document.querySelector('meta[name="elp-version"]')?.content || '';
  const APP_NEWS = [{date: '2 janvier 2027', items: [
    ['Le statut « Écouté »', 'Juste sous « Lu », pour un livre que tu as fini en audio, ici ou dans une autre appli. Ses heures comptent dans tes bilans, même si tu as aussi l’EPUB. Tu peux ensuite supprimer le fichier audio de ton Drive : la fiche garde tout le reste.'],
    ['Écouter', 'Tes livres audio s’écoutent dans l’app, même écran éteint. Tu les ajoutes depuis ton Drive, et ils se rangent sur la fiche du livre, avec le nom des chapitres si tu as aussi l’EPUB.'],
    ['Lire ou écouter', 'Un même livre se lit et s’écoute : sa fiche a deux ronds, et tu reprends là où tu en étais. Dans la liseuse, le petit casque lance la voix, le passage s’éclaire et la page suit.'],
    ['La page d’écoute', 'Les chapitres, la vitesse, une minuterie pour t’endormir et un mode voiture avec de gros boutons.'],
    ['L’accueil', 'La barre de ton livre en cours a son bouton pour écouter. Sur les autres pages, un petit rond suit la voix et la met en pause.'],
    ['Livres audio', 'Tu peux noter un livre que tu écoutes dans une autre appli : en l’ajoutant sans fichier, ou dans le menu « Statut » de sa fiche. Le crayon de sa carte te demande où tu en es, avec deux roulettes.'],
    ['Bibliothèque', 'Un petit casque sur les couvertures de tes livres audio, et un filtre « Lire ou écouter » pour les retrouver.'],
    ['Bilans', 'Tes heures d’écoute dans le mois et dans l’année, et une rangée de dix badges, « Ce que j’écoute ».'],
  ]}, {date: '1er janvier 2027', items: [
    ['Le quiz', 'Les questions des mangas sont refaites, et il y en a deux nouvelles : leur genre, avec le sceau de ta fiche, et leur place dans ta pile. Les séries choisies ont la même page que tes romans, avec leur monde, leur ambiance et le tome où tu reprends.'],
  ]}, {date: '30 décembre 2026', items: [
    ['Le quiz', 'La roue « Je fouille ta pile… » est refaite : elle s’arrête sur chacun des livres trouvés, le meilleur en dernier, puis chaque couverture sort de sa part. Si tu touches l’écran, tes livres s’affichent tout de suite.'],
  ]}, {date: '29 décembre 2026', items: [
    ['Le quiz', 'Les romans choisis pour toi ont une nouvelle page : les couvertures sortent d’une pile, et celle que tu touches glisse dans un volet avec sa fiche et son résumé.'],
  ]}, {date: '28 décembre 2026', items: [
    ['Le quiz', 'Toutes les questions pour les romans sont refaites, du mood à la saga, et il y en a deux nouvelles : ta priorité de lecture et la date de sortie. Pour le spice, tu fais glisser une étoile et la flamme grandit avec elle. Pour les autres, tu coches tout ce qui te fait envie.'],
  ]}, {date: '27 décembre 2026', items: [
    ['Le quiz', 'Il s’ouvre en grand depuis « Quel sera mon prochain livre ? », avec une nouvelle première page, puis tes romans et tes mangas en couvertures pour choisir. Sur tablette et sur téléphone.'],
  ]}, {date: '26 décembre 2026', items: [
    ['Ta prochaine lecture', 'Le quiz est refait : une carte qui change avec la saison, des questions pour les romans et d’autres pour les mangas, une roue avec les titres de ta pile, puis jusqu’à cinq livres choisis pour toi.'],
  ]}, {date: '22 décembre 2026', items: [
    ['Bouton Retour', 'Sur Android, il ferme ce qui est ouvert puis revient d’un écran, au lieu de fermer l’app.'],
    ['Lecture', 'Aller voir une annotation ne change plus ta page, et un livre s’ouvre à la progression que tu as notée.'],
    ['Vitesse', 'Les pages se tournent plus vite, et tes mangas s’ouvrent sans attendre tout le fichier.'],
    ['Tes appareils', 'Ce que tu écris sur ta tablette et ton téléphone s’additionne, et une copie de secours part chaque jour dans ton Drive.'],
    ['Mangas', 'Tes chapitres en scan sont comptés à part, et un tome remis dans ton Drive retrouve sa fiche.'],
    ['Succès', 'Relire un livre ne te fait plus perdre de badge, et la grille du Bingo reste la même toute la saison.'],
  ]}, {date: '8 décembre 2026', items: [
    ['Réglages', 'Un sommaire en trois encadrés, le mode Nuit et ton objectif réglés sur leur ligne, une page pour tes auteurs suivis, tes filtres (à renommer ou supprimer) et ton compte.'],
    ['Tes appareils', 'Tes réglages sont maintenant les mêmes sur ton téléphone et ta tablette : Nuit, objectif, filtres, tris, outils de la liseuse, rythme de lecture et recherches récentes.'],
    ['Menu', 'Une petite bulle « À jour » à côté du point, le mot « Nuit » devant l’interrupteur, et le menu se ferme en le glissant vers la gauche.'],
    ['Bilans', 'Pages lues et note moyenne avec l’objectif, un coup de cœur mis en avant, les sagas terminées repérées toutes seules, un résumé pour chaque mois et des flèches pour changer d’année.'],
    ['Découverte', 'La couverture VO en attendant la française, ou une couverture prune à ton style, et les prochaines sorties rangées par mois.'],
    ['Lecture', 'Les outils s’ouvrent par-dessus le texte, « J’apprends ton rythme » pendant que l’app apprend, et un texte plus grand sur tablette.'],
    ['Ajouter un livre', 'L’app te prévient quand un livre est déjà dans ta bibliothèque, et « Voici ton livre » une fois le fichier choisi.'],
  ]}];
  const accountInfo = {email: '', since: ''};
  (compteLecture.user?.() ?? Promise.resolve(null)).then(user => {
    if (!user) return;
    accountInfo.email = user.email || '';
    const created = user.created_at ? new Date(user.created_at) : null;
    if (created && !Number.isNaN(created.getTime())) {
      accountInfo.since = created.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}).replace(/^1 /, '1er ');
    }
  }).catch(() => {});
  const filterLabel = filters => [...filterLabelOrder, ...extraFilterKinds].flatMap(name => filters[name] ?? []).filter(Boolean).join(' · ');
  const octets = bytes => {
    if (!(bytes > 0)) return '';
    const go = bytes / 1e9;
    if (go >= 1) return go.toLocaleString('fr-FR', {maximumFractionDigits: 1}) + ' Go';
    return Math.max(1, Math.round(bytes / 1e6)).toLocaleString('fr-FR') + ' Mo';
  };
  // Mes dossiers (Réglages, 17 déc.) : l'arbre de ses dossiers avec leurs livres, même les dossiers vides que la
  // bibliothèque ne montre pas. Supprimer un dossier qui contient des livres ou des sous-dossiers les range d'abord
  // là où elle l'a choisi (les sous-dossiers gardent leur nom ; un dossier du même nom déjà là est réutilisé).
  function folderSummary() {
    const known = new Set(folders.map(folder => folder.id));
    const byId = new Map(folders.map((folder, order) => [folder.id, {id: folder.id, name: folder.name,
      parent: known.has(folder.parent) ? folder.parent : null, order, direct: 0, books: new Set(), children: []}]));
    for (const entry of byId.values()) if (entry.parent) byId.get(entry.parent).children.push(entry.id);
    for (const book of books) for (const id of new Set(book.folderIds ?? [])) {
      let entry = byId.get(id);
      if (entry) entry.direct++;
      const seen = new Set();
      while (entry && !seen.has(entry.id)) { seen.add(entry.id); if (!isScanChapter(book)) entry.books.add(book.id); entry = entry.parent && byId.get(entry.parent); }
    }
    return [...byId.values()].map(({books: inside, ...entry}) => ({...entry, total: inside.size}));
  }
  let folderWork = null;
  function afterFolderChange(library) {
    updateStoredLibrary(library);
    if (!catalogueView.hidden) drawCollections();
  }
  async function moveFolderContent(from, parent) {
    for (const child of folders.filter(folder => folder.parent === from)) {
      const nameKey = child.nameKey ?? key(child.name);
      let target = folders.find(folder => folder.parent === parent && (folder.nameKey ?? key(folder.name)) === nameKey && folder.id !== child.id);
      if (!target) {
        const id = `folder:${crypto.randomUUID()}`;
        const result = await storage.createFolder({name: child.name, nameKey, parent, id});
        folders = result.folders;
        target = folders.find(folder => folder.id === id) || folders.find(folder => folder.parent === parent && folder.nameKey === nameKey);
      }
      if (!target) throw Error('Dossier introuvable.');
      for (const book of books.filter(item => item.folderIds?.includes(child.id))) {
        const moved = await storage.moveBook(book.id, child.id, target.id);
        if (moved?.book) Object.assign(book, moved.book);
      }
      await moveFolderContent(child.id, target.id);
    }
  }
  function removeLibraryFolder(id, destination = null) {
    if (folderWork) return folderWork;
    folderWork = (async () => {
      if (!folders.some(folder => folder.id === id)) return;
      await moveFolderContent(id, destination ?? libraryFolderRoot);
      for (const book of books.filter(item => item.folderIds?.includes(id))) {
        const moved = await storage.moveBook(book.id, id, destination);
        if (moved?.book) Object.assign(book, moved.book);
      }
      afterFolderChange(await storage.removeSelection({books: [], folders: [id]}));
    })().finally(() => { folderWork = null; });
    return folderWork;
  }
  function removeEmptyFolders(ids) {
    if (folderWork) return folderWork;
    folderWork = (async () => {
      const present = ids.filter(id => folders.some(folder => folder.id === id));
      if (present.length) afterFolderChange(await storage.removeSelection({books: [], folders: present}));
    })().finally(() => { folderWork = null; });
    return folderWork;
  }

  // Lectures en trop (choix de la lectrice, 17 déc.) : un livre lu qui repasse en pile à lire demande s'il avait vraiment été lu,
  // et un appui long sur un livre de Bilans propose « Ouvrir la fiche » ou « Retirer de mes bilans ».
  function readingDateText(parts, stamp, precision = parts?.year && !parts?.day ? 'month' : 'day') {
    let date = null;
    if (parts?.year && parts?.month) date = new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day) || 1);
    else if (stamp) date = new Date(Number(stamp));
    if (!date || Number.isNaN(+date)) return '';
    if (precision === 'year') return 'de ' + date.getFullYear();
    if (precision === 'month') return 'de ' + new Intl.DateTimeFormat('fr', {month: 'long', year: 'numeric'}).format(date);
    return 'du ' + new Intl.DateTimeFormat('fr', {day: 'numeric', month: 'long', year: 'numeric'}).format(date);
  }
  // « Ajouter le fichier » d'un livre sans fichier (maquette page 5, choix B) : un volet, Drive ou appareil.
  // Le fichier de l'appareil se choisit tout de suite (geste de l'utilisatrice), puis le formulaire le relie à la fiche.
  let fileSourceInput = null;
  function askFileSource(target) {
    const sheet = tagUi.sheet;
    const isManga = isMangaBook(target);
    sheet.open(body => {
      sheet.title(body, 'Ajouter le fichier');
      sheet.el(body, 'p', 'et-text', 'Le livre garde sa fiche, tes dates et ta note.');
      const row = sheet.el(body, 'div', 'et-actions');
      const drive = sheet.press(row, 'et-button et-main', 'Choisir dans mon Drive', () => {
        sheet.close(() => openSecondary('add', null, undefined, {linkTo: target, linkStart: {drive: true}}));
      });
      drive.dataset.etFocus = '';
      sheet.press(row, 'et-button', 'Choisir sur mon appareil', () => {
        fileSourceInput?.remove();
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        input.multiple = isManga;
        input.accept = isManga ? '.cbz,.cbr,.pdf,application/pdf,application/zip,application/x-cbz,application/vnd.comicbook+zip,application/vnd.comicbook-rar,application/x-cbr,application/x-rar-compressed,application/vnd.rar'
          : '.epub,.pdf,application/epub+zip,application/pdf';
        input.addEventListener('change', () => {
          const files = [...(input.files || [])];
          input.remove();
          if (files.length) openSecondary('add', null, undefined, {linkTo: target, linkStart: {files}});
        }, {once: true});
        document.body.append(input);
        fileSourceInput = input;
        input.click();
        sheet.close();
      });
    });
  }
  function askFinishedReading(book) {
    return new Promise(resolve => {
      const sheet = tagUi.sheet;
      let answered = false;
      const done = value => { if (answered) return; answered = true; resolve(value); };
      sheet.open(body => {
        sheet.title(body, `Tu avais lu «\u00a0${book.title}\u00a0» ?`);
        const when = readingDateText(book.readingEnd, book.finishedAt);
        sheet.el(body, 'p', 'et-text', when ? `Il est noté comme lu ${when.replace(/^du /, 'le ').replace(/^de /, 'en ')}.` : 'Il est noté comme lu.');
        const row = sheet.el(body, 'div', 'et-actions');
        const choice = (label, hint, value, main) => {
          const control = sheet.press(row, 'et-button et-choice' + (main ? ' et-main' : ''), label, () => { done(value); sheet.close(); });
          if (hint) sheet.el(control, 'small', '', hint);
          return control;
        };
        choice('Non, je ne l’ai pas lu', 'Il ne compte plus dans tes bilans', 'forget', true).dataset.etFocus = '';
        choice('Oui, je le relirai', 'La lecture reste dans tes bilans', 'keep');
        choice('Garder « Terminé »', '', null);
      });
      sheet.onClose(() => done(null));
    });
  }
  // Statut choisi ailleurs que dans la fiche (listes) : même question avant de quitter « Terminé ».
  async function statusChangeFor(book, status) {
    if (book.status !== 'Terminé' || status === 'Terminé' || status === 'En cours') return readingStatusChange(book, status);
    const answer = await askFinishedReading(book);
    return answer ? readingStatusChange(book, status, new Date(), {keepReading: answer === 'keep'}) : null;
  }
  function reopenBalances() {
    if (other.hidden || other.dataset.view !== 'balances') return;
    const top = window.scrollY;
    balancesRestoring = true;
    try { openSecondary('balances', null, sidebarToggle); } finally { balancesRestoring = false; }
    window.scrollTo({top, behavior: 'instant'});
  }
  async function forgetReading(book, records) {
    const history = book.readingHistory || [];
    const kept = history.filter((_, index) => !records.includes(index));
    const changes = {updatedAt: Date.now()};
    if (kept.length !== history.length) changes.readingHistory = kept;
    if (records.includes(-1) && book.status === 'Terminé') {
      Object.assign(changes, readingStatusChange({...book, readingHistory: kept}, 'À lire', new Date(), {keepReading: false}));
    }
    Object.assign(book, await storage.patchBook(book.id, changes));
    collections[0].ids = books.filter(item => item.status === 'À lire').map(item => item.id);
  }
  function askForgetReading(row) {
    const book = books.find(item => item.id === row.dataset.bookId);
    if (!book) return;
    const records = row.dataset.records.split(',').map(Number).filter(Number.isInteger);
    const current = records.includes(-1) && book.status === 'Terminé';
    const when = readingDateText(null, Number(row.dataset.end), row.dataset.precision);
    const sheet = tagUi.sheet;
    sheet.open(body => {
      sheet.title(body, `Retirer «\u00a0${book.title}\u00a0» de tes bilans ?`);
      sheet.el(body, 'p', 'et-text', `${when ? `Sa lecture ${when}` : 'Cette lecture'} ne comptera plus. ${current
        ? 'Le livre repassera en pile à lire.' : 'Le livre reste dans ta bibliothèque.'}`);
      const actions = sheet.el(body, 'div', 'et-actions');
      sheet.press(actions, 'et-button et-main', 'Retirer de mes bilans', async () => {
        sheet.close();
        const notify = tagUi.toastIn(null);
        try { await forgetReading(book, records); }
        catch { notify('Le retrait n’a pas pu être enregistré. Réessaie.'); return; }
        reopenBalances();
        notify(`«\u00a0${book.title}\u00a0» ne compte plus dans tes bilans.`);
      }).dataset.etFocus = '';
      sheet.press(actions, 'et-button', 'Garder', () => sheet.close());
    });
  }
  tagUi.hold(otherBody, '.reading-balances button.rb-row[data-records]', row => {
    tagUi.menu(row, [
      {icon: 'open', label: 'Ouvrir la fiche', action: () => {
        const book = books.find(item => item.id === row.dataset.bookId);
        if (!book) return;
        balancesReturn = {top: window.scrollY, focusId: row.id};
        openSecondary('book', book, row, {fromLibrary: true});
      }},
      {icon: 'trash', label: 'Retirer de mes bilans', action: () => askForgetReading(row)},
    ]);
  });

  function settingsOptions() {
    return {
      state: settingsState,
      onPage: () => syncCatalogueView(),
      dark: () => root.dataset.theme === 'dark',
      setTheme(dark) {
        setTheme(dark ? 'dark' : 'light');
        savePreferences().catch(showStorageError);
      },
      goal: () => annualReadingGoal,
      async setGoal(value) {
        if (!validReadingGoal(value)) return;
        const previous = annualReadingGoal;
        annualReadingGoal = value; goalChosen = true;
        renderProfileYear();
        try { await savePreferences(); } catch (error) { annualReadingGoal = previous; renderProfileYear(); showStorageError(); throw error; }
      },
      authors: () => releaseWatch.authorSettings(),
      authorCount: () => releaseWatch.authors().length,
      folders: {
        list: folderSummary,
        remove: removeLibraryFolder,
        removeEmpty: removeEmptyFolders,
        sheet: tagUi.sheet,
      },
      tags: {
        total: () => tagStore.total(),
        key: bookTagKey,
        visibleEntries: field => { const hidden = tagStore.hiddenKeys(field); return tagStore.entries(field).filter(entry => !hidden.has(entry.key)); },
        hidden: () => tagStore.hidden(),
        hide: (field, label) => tagStore.hide(field, label),
        unhide: (field, label) => tagStore.unhide(field, label),
        replace: (field, label, handlers) => tagUi.replaceFlow(tagStore, field, label, handlers),
      },
      filters: () => savedFilters.map(filters => ({label: filterLabel(filters), name: filterNames[filterSignature(filters)] || ''})),
      applyFilter(index) {
        const filters = savedFilters[index];
        if (!filters) return;
        openCatalogue();
        applyFilters(filters);
      },
      renameFilter(index, name) {
        const filters = savedFilters[index];
        if (!filters) return;
        const signature = filterSignature(filters);
        if (name && name !== filterLabel(filters)) filterNames[signature] = name.slice(0, 60);
        else delete filterNames[signature];
        savePreferences().catch(showStorageError);
      },
      removeFilter(index) {
        const [removed] = savedFilters.splice(index, 1);
        const signature = removed && filterSignature(removed);
        const name = signature && filterNames[signature];
        if (name) delete filterNames[signature];
        savePreferences().catch(showStorageError);
        return () => {
          if (!removed) return;
          savedFilters.splice(Math.min(index, savedFilters.length), 0, removed);
          if (name) filterNames[signature] = name;
          savePreferences().catch(showStorageError);
        };
      },
      account: () => ({
        name: find('.profile-name', sidebar)?.textContent.trim() || '',
        email: accountInfo.email,
        since: accountInfo.since,
        photo: storedPhoto(PHOTO_KEY),
        counts: {
          all: withoutChapters(books).length,
          finished: withoutChapters(books).filter(libraryLists.finished.includes).length,
          pile: withoutChapters(books).filter(libraryLists.pile.includes).length,
        },
        version: APP_VERSION,
      }),
      openList: key => find(`[data-sb-key="${key}"]`, sidebar)?.click(),
      changePhoto: () => find('[data-profile-photo]', sidebar).click(),
      syncState: () => ({state: syncState, text: syncShort()}),
      syncNow: () => storage.syncNow?.() ?? Promise.resolve(),
      backupState: () => storage.backupState?.() ?? Promise.resolve(null),
      aside: () => storage.aside?.() ?? Promise.resolve([]),
      clearAside: retry => storage.clearAside(retry).then(countAside),
      async deviceSpace() {
        const estimate = await navigator.storage?.estimate?.().catch(() => null);
        const offline = await storage.offlineBook?.().catch(() => null);
        const title = offline?.id ? books.find(item => item.id === offline.id)?.title : '';
        return {used: octets(estimate?.usage), offline: title || ''};
      },
      news: () => APP_NEWS,
      logout: () => compteLecture.deviceOnly ? compteLecture.signIn() : find('[data-exit-trigger]').click(),
      deviceOnly: () => compteLecture.deviceOnly,
    };
  }

  // Recherches récentes : 3 gardées sur l'appareil
  const RECENT_KEY = 'elp-recherches-recentes';
  const recentBox = find('[data-recent]');
  const recentList = find('[data-recent-list]');
  let searchFocused = false;
  function readRecent() {
    try { const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(list) ? list.filter(q => typeof q === 'string').slice(0, 3) : []; }
    catch { return []; }
  }
  function writeRecent(list) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 3))); } catch {}
    globalThis.ElpSharedPreferences?.put('recentSearches', list.slice(0, 3));
  }
  // Recherches partagées : celles du compte remplacent celles de l'appareil ; sinon celles de l'appareil partent.
  if (Array.isArray(preferences.recentSearches)) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(preferences.recentSearches.slice(0, 3))); } catch {}
  } else if (readRecent().length) globalThis.ElpSharedPreferences?.put('recentSearches', readRecent());
  if (!preferences.readingPace) {
    try {
      const pace = JSON.parse(localStorage.getItem('elp-rythme-lecture-v1') || 'null');
      if (pace?.words > 0 && pace.minutes > 0) storage.putPreferences({readingPace: pace}).catch(() => {});
    } catch {}
  } else {
    try { localStorage.setItem('elp-rythme-lecture-v1', JSON.stringify(preferences.readingPace)); } catch {}
  }
  function rememberSearch() {
    const q = search.value.trim();
    if (q.length < 2) return;
    writeRecent([q, ...readRecent().filter(item => item.toLowerCase() !== q.toLowerCase())]);
  }
  function recentOpen() {
    return inLibraryRoot() && searchFocused && !search.value.trim() && books.length > 0 && readRecent().length > 0;
  }
  function renderRecent() {
    const open = recentOpen();
    recentBox.hidden = !open;
    if (!open) return;
    const caption = find('[data-search-caption]');
    caption.hidden = false;
    caption.querySelector('small').hidden = true;
    recentList.replaceChildren(...readRecent().map(q => {
      const item = el('li', 'acc-recent-item');
      const pick = el('button', 'acc-recent-pick cursor-interaction');
      pick.type = 'button';
      pick.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
      pick.append(el('span', '', q));
      pick.addEventListener('click', () => { search.value = q; rememberSearch(); renderContent(); });
      const remove = el('button', 'acc-recent-remove cursor-interaction');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Retirer « ${q} » des recherches récentes`);
      remove.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      remove.addEventListener('click', () => { writeRecent(readRecent().filter(item => item !== q)); renderContent(); search.focus({preventScroll: true}); });
      item.append(pick, remove);
      return item;
    }));
  }
  // Toucher la liste ne doit pas faire perdre le focus du champ avant le clic
  recentBox.addEventListener('pointerdown', event => event.preventDefault());
  find('[data-recent-clear]').addEventListener('click', () => { writeRecent([]); renderContent(); });
  search.addEventListener('focus', () => { searchFocused = true; if (recentOpen()) renderContent(); });
  search.addEventListener('blur', () => { searchFocused = false; rememberSearch(); if (inLibraryRoot() && !search.value.trim()) renderContent(); });
  search.addEventListener('keydown', event => { if (event.key === 'Enter') { rememberSearch(); search.blur(); } });

  const previewSpaces = {
    journal: {title: 'Journal', empty: 'Aucune note de lecture.'},
    balances: {title: 'Bilans de lecture'},
    settings: {title: 'Réglages'},
  };

  function openSecondary(view, book = null, source = document.activeElement, {read = false, fromLibrary = false, finishing = false, slide = null, linkTo = null, linkStart = null, chapterIntro = false, fromStart = false} = {}) {
    libraryOrganising = '';
    updateLibraryOrganising();
    closeFolderForm();
    const space = previewSpaces[view];
    markBottomPage(view === 'reading' || space ? view : 'home');
    dismissImport();
    if (view === 'reading') book ??= importedReading();
    restoreFocus = source;
    libraryBookReturn = fromLibrary || view === 'add' ? {top: window.scrollY, id: source?.id} : null;
    if (!catalogueView.hidden) {
      catalogueReturn = {
        top: window.scrollY,
        bookId: restoreFocus?.dataset.book ?? '',
      };
    }
    showWindow();
    other.hidden = false;
    other.dataset.view = view;
    syncCatalogueView();
    if (catalogues.has(scope)) window.scrollTo({top: 0, behavior: 'auto'});
    refreshSidebarPage();
    otherBody.replaceChildren();
    if ((view === 'book' || view === 'reading') && book) {
      root.setAttribute('data-book-open', '');
      bookHost.hidden = false;
      function refreshBookLists() {
        options.author = sorted(unique(books.map(item => item.author).filter(Boolean)));
        collections[0].ids = books.filter(item => item.status === 'À lire').map(item => item.id);
      }
      function home() {
        setScope('home');
        window.scrollTo({top:0, behavior:'instant'});
        sidebarToggle.focus({preventScroll:true});
      }
      disposeBook = mountSavedBook({
        editPal: ({finishing = false, slide = null} = {}) => openSecondary('add', book, source, {fromLibrary, finishing, slide}),
        relations: {
          books, key, cover: catalogueCover, askFinishedReading,
          addFile: target => askFileSource(target),
          changeAudio: storage.drive?.ready ? changeAudio : null, removeAudio, forgetAudio,
          discover: releaseWatch.discoveries, openDiscovery: discoveryPage.openBook,
          openSaved(nextBook) {
            const libraryReturn = libraryBookReturn;
            const galleryReturn = catalogueReturn;
            openSecondary('book', nextBook, source, {fromLibrary});
            libraryBookReturn = libraryReturn;
            catalogueReturn = galleryReturn;
          },
          // Fiche d'une série de manga : toucher un tome l'ouvre dans la liseuse ; une case vide ouvre « Ajouter un livre ».
          // Chapitre en scan suivant (choix de la lectrice, 20 déc.) : « Chapitre 90 » passe en haut de la liseuse.
          // fromStart : déjà lu, il s'ouvre à sa première page.
          readSaved(nextBook, {chapterIntro: intro = false, fromStart = false} = {}) {
            const libraryReturn = libraryBookReturn;
            const galleryReturn = catalogueReturn;
            openSecondary('book', nextBook, source, {fromLibrary, read: true, chapterIntro: intro, fromStart});
            libraryBookReturn = libraryReturn;
            catalogueReturn = galleryReturn;
          },
          addBook() { openSecondary('add', null, source); },
          async saveBook(target, changes) {
            const updated = await storage.patchBook(target.id, changes);
            Object.assign(target, updated);
            refreshBookLists();
            return target;
          },
        },
        folderOptions: bookFolderOptions(),
        releaseWatch, folderChoices: () => folders.map(folder => ({id:folder.id,name:folderPath(folder)})),
        root, host: bookHost, book, storage, engine: coverReader, bookTagOptions, refreshIcons, home: fromLibrary ? returnFromSecondary : home,
        startInReader: (read || view === 'reading') && canOpenBookReader(book), chapterIntro, fromStart,
        returnToLibrary: fromLibrary ? returnFromSecondary : null,
        openSidebar: opener => setSidebarOpen(true, opener),
        setReaderTheme(theme) {setTheme(theme);savePreferences().catch(showStorageError);},
        onError: showStorageError,
        onSave(updated) {
          const readingChanged = book.progress !== updated.progress || book.status !== updated.status ||
            book.lastReadingAt !== updated.lastReadingAt;
          Object.assign(book, updated);
          refreshBookLists();
          if (readingChanged && other.hidden) renderContent();
        },
        onRemove() {
          const index = books.findIndex(item => item.id === book.id);
          if (index >= 0) books.splice(index, 1);
          refreshBookLists();
          if (root.hasAttribute('data-book-open') && bookHost.dataset.bookId === book.id) home();
        },
      });
      return;
    }
    if (view === 'balances') {
      // Ouverture depuis la barre du bas : on repart du bilan de l'année ; retour d'un livre : on garde la vue.
      if (!balancesRestoring) for (const key of Object.keys(balancesState)) delete balancesState[key];
      // Ouverture depuis la barre latérale : directement sur l'année, le mois ou la liste des livres.
      if (balancesStart && !balancesRestoring) balancesState.view = balancesStart;
      balancesStart = null;
      balancesApi = mountReadingBalances(otherBody, {
        onViewChange: () => syncCatalogueView(),
        books, goal: () => annualReadingGoal, cover: catalogueCover, discoveries: releaseWatch.discoveries,
        succes: () => succesApi,
        // Romans | Mangas : le même choix que dans Ma bibliothèque.
        kind: () => libraryKind, isManga: isMangaBook,
        setKind: next => { libraryKind = next === 'mangas' ? 'mangas' : 'romans'; try { localStorage.setItem(libraryKindStore, libraryKind); } catch {} },
        mangaGoal: () => annualMangaGoal,
        saveMangaGoal: async value => {
          if (!validReadingGoal(value)) throw new Error('objectif invalide');
          const previous = annualMangaGoal;
          annualMangaGoal = value;
          try { await savePreferences(); } catch (error) { annualMangaGoal = previous; throw error; }
        },
        saveGoal: async value => {
          if (!validReadingGoal(value)) throw new Error('objectif invalide');
          const previous = annualReadingGoal;
          annualReadingGoal = value; goalChosen = true;
          try { await savePreferences(); } catch (error) { annualReadingGoal = previous; throw error; }
        },
        state: balancesState,
        onBook: (selected, from) => {
          balancesReturn = {top: window.scrollY, focusId: from?.id || ''};
          openSecondary('book', selected, from || source, {fromLibrary: true});
        },
        // Ouvre la saga dépliée dans Ma bibliothèque (onglet Tous mes livres), à sa place dans la mosaïque.
        onSaga: first => {
          const id = sagaKey(first);
          catalogues.get('all').expandedSagas.set(id, true);
          openCatalogue('all');
          requestAnimationFrame(() => {
            const folder = all('[data-saga-folder]').find(item => item.dataset.sagaFolder === id);
            folder?.scrollIntoView({block: 'center', behavior: 'instant'});
            folder?.focus({preventScroll: true});
          });
        },
        // Case « terminée » : son choix est gardé sur chaque tome (et passe avant Hardcover) ; cochée, elle retient aussi le nombre de tomes.
        saveSagaFinished: async (volumes, finished, total) => {
          const updates = volumes.map(book => {
            const updated = {...book, sagaFinished: finished};
            if (finished && total) updated.seriesTotal = total;
            return [book, updated];
          });
          const before = volumes.map(book => [book, {sagaFinished: book.sagaFinished ?? null, seriesTotal: book.seriesTotal ?? null}]);
          for (const [, updated] of updates) await storage.putBook(updated);
          for (const [book, updated] of updates) Object.assign(book, updated);
          // Pour « Annuler » : chaque tome retrouve ce qu'il avait.
          return async () => {
            for (const [book, values] of before) { const restored = {...book, ...values}; await storage.putBook(restored); Object.assign(book, restored); }
          };
        },
        sagaInfo: sagaChecks,
      });
      window.scrollTo({top: 0, behavior: 'instant'});
      return;
    }
    const title = space?.title ?? (view === 'add' ? 'Ajouter un livre' : view === 'collections' ? 'Mes collections' : book?.title ?? 'Aucune lecture en cours');
    if (view !== 'add' && view !== 'settings') otherBody.append(el('h2','',title));
    if (space?.empty) otherBody.append(el('p','',space.empty));
    if (view === 'settings') {
      if (!settingsRestoring) settingsState.page = 'home';
      settingsApi = mountSettings(otherBody, settingsOptions());
      syncCatalogueView();
      window.scrollTo({top: 0, behavior: 'instant'});
      catalogueBack.focus({preventScroll: true});
      return;
    }
    if (view === 'add') {
      showAddBook(book, () => openSecondary('book',book,source,{fromLibrary}), {finishing, slide, linkTo, linkStart});
      return;
    }
    if (view === 'collections') for (const entry of collections) otherBody.append(button(entry.name,'menu-row',() => setScope('collection',entry)));
    catalogueBack.focus({preventScroll: true});
  }

  function moveGenre(from, to) {
    const start = ownOrder.findIndex(genre => genre.name === from);
    const end = ownOrder.findIndex(genre => genre.name === to);
    if (start < 0 || end < 0 || start === end) return;
    ownOrder.splice(end, 0, ...ownOrder.splice(start, 1));
    savePreferences().catch(showStorageError);
    renderGrid();
    all('[data-genre]',grid).find(tile => tile.dataset.genre === from)?.focus({preventScroll:true});
    announce(`${from} déplacé dans Mon ordre.`);
  }

  function finishGesture(apply) {
    if (!gesture) return;
    const {tile, target, timer, dragging} = gesture;
    clearTimeout(timer);
    gesture = null;
    if (!dragging) return;
    tile.dataset.skipClick = 'true';
    setTimeout(() => { delete tile.dataset.skipClick; }, 0);
    tile.classList.remove('dragging');
    target?.classList.remove('drop-target');
    if (apply && target) moveGenre(tile.dataset.genre,target.dataset.genre);
  }

  function beginGesture(tile, x, y, pointer) {
    if (!tile || sort !== 'custom') return;
    finishGesture(false);
    const timer = setTimeout(() => {
      if (!gesture) return;
      gesture.dragging = true;
      tile.classList.add('dragging');
      if (pointer !== null && tile.isConnected) tile.setPointerCapture(pointer);
    }, 380);
    gesture = {tile, timer, x, y, pointer, target: null, dragging: false};
  }

  function updateGesture(x, y) {
    if (!gesture.dragging) {
      if (Math.hypot(x - gesture.x, y - gesture.y) > 9) finishGesture(false);
      return;
    }
    const hit = document.elementFromPoint(x,y)?.closest('[data-genre]');
    const target = hit && hit !== gesture.tile ? hit : null;
    if (gesture.target === target) return;
    gesture.target?.classList.remove('drop-target');
    gesture.target = target;
    gesture.target?.classList.add('drop-target');
  }

  grid.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.button !== 0 || !event.isPrimary) return;
    beginGesture(event.target.closest('[data-genre]'), event.clientX, event.clientY, event.pointerId);
  });
  root.addEventListener('pointermove', event => {
    if (gesture?.pointer === event.pointerId) updateGesture(event.clientX, event.clientY);
  });
  root.addEventListener('pointerup', event => { if (gesture?.pointer === event.pointerId) finishGesture(true); });
  root.addEventListener('pointercancel', event => { if (gesture?.pointer === event.pointerId) finishGesture(false); });
  grid.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) { finishGesture(false); return; }
    const {clientX, clientY} = event.touches[0];
    beginGesture(event.target.closest('[data-genre]'), clientX, clientY, null);
  }, {passive: true});
  grid.addEventListener('touchmove', event => {
    if (gesture?.pointer !== null || event.touches.length !== 1) return;
    if (gesture.dragging && event.cancelable) event.preventDefault();
    const {clientX, clientY} = event.touches[0];
    updateGesture(clientX,clientY);
  }, {passive: false});
  grid.addEventListener('touchend', event => {
    if (gesture?.pointer !== null) return;
    if (gesture.dragging && event.cancelable) event.preventDefault();
    finishGesture(true);
  }, {passive: false});
  grid.addEventListener('touchcancel', () => finishGesture(false), {passive: true});
  grid.addEventListener('contextmenu', event => { if (gesture?.dragging) event.preventDefault(); });
  grid.addEventListener('keydown', event => {
    const columns = Number(window.getComputedStyle(grid).getPropertyValue('--genre-columns')) || 3;
    const offsets = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns};
    if (!event.altKey || sort !== 'custom' || !(event.key in offsets)) return;
    const tiles = all('[data-genre]',grid);
    const target = tiles[tiles.indexOf(event.target) + offsets[event.key]];
    if (!target || !tiles.includes(event.target)) return;
    event.preventDefault();
    moveGenre(event.target.dataset.genre,target.dataset.genre);
  });

  sidebarToggle.addEventListener('click', () => setSidebarOpen(true));
  find('[data-sidebar-dismiss]').addEventListener('click', () => setSidebarOpen(false));
  // Glisser le menu vers la gauche le ferme : il suit le doigt, la page s'éclaircit en même temps.
  // Au lâcher, il se ferme s'il a été poussé au-delà d'un tiers ou d'un geste rapide, sinon il revient.
  {
    const drawer = find('.sidebar-drawer');
    const scrim = find('[data-sidebar-dismiss]');
    let drag = null;
    const reset = () => {
      drawer.style.removeProperty('transform');
      drawer.style.removeProperty('transition');
      scrim.style.removeProperty('opacity');
      scrim.style.removeProperty('transition');
    };
    drawer.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' || root.dataset.sidebarOpen !== 'true' || drag) return;
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, moving: false, shift: 0, samples: []};
    });
    drawer.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moving) {
        // Un geste surtout vertical fait défiler le menu ; seul un geste vers la gauche le déplace.
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        if (dx > -8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        drag.moving = true;
        drag.x = event.clientX;
        drawer.setPointerCapture(event.pointerId);
        drawer.style.transition = 'none';
        scrim.style.transition = 'none';
      }
      drag.shift = Math.max(0, drag.x - event.clientX);
      // Vitesse au lâcher : seulement les 100 dernières millisecondes du geste.
      drag.samples.push({x: event.clientX, t: event.timeStamp});
      while (drag.samples.length > 2 && event.timeStamp - drag.samples[0].t > 100) drag.samples.shift();
      drawer.style.transform = `translateX(${-drag.shift}px)`;
      scrim.style.opacity = String(Math.max(0, 1 - drag.shift / drawer.offsetWidth));
    });
    const release = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const {moving, shift, samples} = drag;
      drag = null;
      if (!moving) return;
      // Le toucher qui suit un glissement n'ouvre aucune page.
      const swallow = stop => { stop.stopPropagation(); stop.preventDefault(); };
      drawer.addEventListener('click', swallow, {capture: true, once: true});
      setTimeout(() => drawer.removeEventListener('click', swallow, {capture: true}), 350);
      const first = samples[0];
      const speed = first ? (first.x - event.clientX) / Math.max(1, event.timeStamp - first.t) : 0;
      const close = event.type === 'pointerup' && (shift > drawer.offsetWidth / 3 || speed > 0.11);
      reset();
      if (close) setSidebarOpen(false);
    };
    drawer.addEventListener('pointerup', release);
    drawer.addEventListener('pointercancel', release);
    // Pendant le glissement, le navigateur ne lance ni défilement ni élan : le toucher suivant reste un vrai toucher.
    drawer.addEventListener('touchmove', event => { if (drag?.moving && event.cancelable) event.preventDefault(); }, {passive: false});
  }
  sidebarLayer.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = all('button', sidebarLayer).filter(button => !button.disabled && !button.hidden);
    const first = focusable[0];
    const last = focusable.at(-1);
    const edge = event.shiftKey ? first : last;
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus({preventScroll: true});
  });
  organiseButton.addEventListener('click', () => showWindow(openWindow ? '' : 'organiser'));
  all('[data-organise-choice]').forEach(choice => {
    choice.addEventListener('click', () => showWindow(choice.dataset.organiseChoice));
  });
  all('[data-close-window]').forEach(control => control.addEventListener('click', () => showWindow('', true)));
  all('[data-menu-back]').forEach(control => control.addEventListener('click', () => showWindow('organiser')));
  const toolbar = find('.toolbar');
  root.addEventListener('click', event => {
    if (openWindow && !event.composedPath().includes(toolbar) && !event.composedPath().includes(removalItems)) showWindow();
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || exitDialog.open || folderDialog.open) return;
    if (openWindow) {
      if (openWindow === 'organiser') showWindow('', true);
      else showWindow('organiser');
    } else if (root.dataset.sidebarOpen === 'true') {
      event.preventDefault();
      setSidebarOpen(false);
    }
  });
  all('[data-sort-choice]').forEach(choice => choice.addEventListener('click', () => {
    sort = choice.dataset.sortChoice;
    all('[data-sort-choice]').forEach(item => item.setAttribute('aria-pressed',String(item === choice)));
    renderContent();
    savePreferences().catch(showStorageError);
  }));
  for (const choice of bookSortChoices) {
    choice.addEventListener('click', () => {
      bookSort = choice.dataset.bookSort;
      for (const catalogue of catalogues.values()) catalogue.sort = bookSort;
      for (const item of bookSortChoices) item.setAttribute('aria-pressed', String(item === choice));
      renderContent();
      savePreferences().catch(showStorageError);
    });
  }
  catalogueFavorite.addEventListener('change', showDraft);
  find('[data-clear-filters]').addEventListener('click', () => {
    draft = emptyFilters();
    catalogueFavorite.checked = false;
    resetFilterPanel();
    filterPicker.focus({preventScroll: true});
  });
  find('[data-apply-filters]').addEventListener('click', () => {
    if (!catalogueView.hidden) favoritesOnly = catalogueFavorite.checked;
    applyFilters(selectedDraft());
  });
  find('[data-save-filter]').addEventListener('click', saveAppliedFilters);
  saveCatalogueFilter.addEventListener('click', saveAppliedFilters);
  bindBookGesture(find('.reading', libraryContent), importedReading);
  // Barre du bas : l'onglet réagit dès que le doigt le touche, la page se prépare juste après
  // (sinon le médaillon attend la fin du rendu et le changement de page paraît lent).
  // Si le doigt glisse (pour faire défiler) ou se lève ailleurs, l'onglet d'avant reprend sa place.
  const bottomPageNow = () => find('[aria-current="page"]', navDock)?.dataset.bottomPage ?? null;
  let navPress = null;
  navDock.addEventListener('pointerdown', event => {
    const target = event.target.closest('[data-bottom-page]');
    if (!target || target.matches('.nav-reading') || event.button !== 0 || !event.isPrimary) return;
    const from = bottomPageNow();
    navPress = {id: event.pointerId, target, from, x: event.clientX, y: event.clientY};
    target.dataset.pressFrom = from ?? '';
    markBottomPage(target.dataset.bottomPage);
  });
  const undoNavPress = () => {
    if (!navPress) return;
    const {target, from} = navPress;
    navPress = null;
    delete target.dataset.pressFrom;
    markBottomPage(from);
  };
  navDock.addEventListener('pointermove', event => {
    if (navPress?.id === event.pointerId && Math.hypot(event.clientX - navPress.x, event.clientY - navPress.y) > 12) undoNavPress();
  });
  navDock.addEventListener('pointercancel', event => { if (navPress?.id === event.pointerId) undoNavPress(); });
  navDock.addEventListener('pointerup', event => {
    if (navPress?.id !== event.pointerId) return;
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-bottom-page]');
    if (under !== navPress.target) undoNavPress();
    else navPress = null;
  });
  // Retoucher l'onglet déjà ouvert : la page remonte en haut, sans changer de vue.
  function sameBottomView(choice) {
    const page = choice.dataset.bottomPage;
    if (page === 'balances') return !other.hidden && other.dataset.view === 'balances' && balancesApi?.view !== 'books' && !balancesApi?.inSuccesFamily;
    if (!other.hidden) return false;
    if (page === 'home') return scope === 'home';
    if (page === 'decouverte') return scope === 'decouverte';
    if (page === 'library') return scope === 'all' && !currentFolder() && catalogueMode === 'overview';
    return false;
  }
  all('[data-view-choice]:not([data-book-gesture])').forEach(choice => choice.addEventListener('click',() => {
    if (choice.closest('[data-nav-dock]') && !choice.matches('.nav-reading')) {
      const from = 'pressFrom' in choice.dataset ? choice.dataset.pressFrom || null : bottomPageNow();
      delete choice.dataset.pressFrom;
      markBottomPage(choice.dataset.bottomPage);
      if (from === choice.dataset.bottomPage && sameBottomView(choice)) {
        window.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
        return;
      }
      requestAnimationFrame(() => setTimeout(() => openViewChoice(choice), 0));
    } else if (choice.matches('.nav-reading') && readingChoiceSwallow) {
      readingChoiceSwallow = false;
    } else openViewChoice(choice);
  }));
  // Rond Lecture : appui long (ou Maj + Entrée) → bulle avec tes livres en cours, le dernier ouvert d'abord.
  let readingChoiceSwallow = false;
  {
    const round = find('.nav-reading', navDock);
    let press = null;
    const stop = () => { clearTimeout(press?.timer); press = null; };
    round.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || readingBooks().length < 2) return;
      stop();
      readingChoiceSwallow = false;
      press = {id: event.pointerId, x: event.clientX, y: event.clientY};
      press.timer = setTimeout(() => { stop(); readingChoiceSwallow = true; openReadingChoice(round); }, 480);
    });
    round.addEventListener('pointermove', event => {
      if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) stop();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) round.addEventListener(type, stop);
    round.addEventListener('contextmenu', event => { if (readingBooks().length > 1) event.preventDefault(); });
    round.addEventListener('keydown', event => {
      if (!((event.key === 'Enter' && event.shiftKey) || event.key === 'ContextMenu') || readingBooks().length < 2) return;
      event.preventDefault();
      if (!event.repeat) openReadingChoice(round);
    });
  }
  function openReadingChoice(source) {
    const list = readingBooks();
    if (list.length < 2) return;
    closeReadingChoice();
    const scrim = el('div', 'nav-choice-scrim');
    const bubble = el('div', 'nav-choice');
    bubble.setAttribute('role', 'dialog');
    bubble.setAttribute('aria-label', 'Reprendre un livre en cours');
    bubble.append(el('p', 'nav-choice-cap', 'Reprendre'));
    for (const book of list) {
      const row = el('button', 'nav-choice-row cursor-interaction');
      row.type = 'button';
      const progress = Math.max(0, Math.min(100, Number(book.progress) || 0));
      row.setAttribute('aria-label', `${book.title}, ${book.author || ''}, ${progress} %`);
      const cover = el('span', 'nav-choice-cover');
      if (book.coverData) {
        const art = el('img');
        art.alt = '';
        art.decoding = 'async';
        setCover(art, book.coverData);
        cover.append(art);
      }
      const text = el('span', 'nav-choice-text');
      text.append(el('span', 'nav-choice-title', book.title), el('span', 'nav-choice-author', book.author || ''));
      row.append(cover, text, el('span', 'nav-choice-progress', `${progress} %`));
      row.addEventListener('click', () => { closeReadingChoice(); openSecondary('reading', book, source, {fromLibrary: true}); });
      bubble.append(row);
    }
    const close = event => { if (event.type === 'keydown' && event.key !== 'Escape') return; closeReadingChoice(); source.focus({preventScroll: true}); };
    // Le doigt de l'appui long est encore posé : le voile n'écoute qu'une fois le doigt levé (sinon il refermerait la bulle aussitôt).
    if (readingChoiceSwallow) {
      scrim.style.pointerEvents = 'none';
      addEventListener('pointerup', () => setTimeout(() => { scrim.style.pointerEvents = ''; }, 0), {once: true, capture: true});
    }
    scrim.addEventListener('click', close);
    bubble.addEventListener('keydown', close);
    readingChoiceClose = () => { scrim.remove(); bubble.remove(); readingChoiceClose = null; };
    find('.library-destinations').append(scrim, bubble);
    find('.nav-choice-row', bubble).focus({preventScroll: true});
  }
  let readingChoiceClose = null;
  function closeReadingChoice() { readingChoiceClose?.(); }
  // Découverte : l'étoile de l'icône devient pleine et prune, avec son point, quand il y a du nouveau depuis ta dernière visite.
  function refreshNavNews() {
    const button = find('[data-bottom-page="decouverte"]', navDock);
    let fresh = false;
    try { fresh = !(scope === 'decouverte' && other.hidden) && (discoveryPage.newCounts?.().all || 0) > 0; } catch {}
    button.toggleAttribute('data-news', fresh);
    if (fresh) button.setAttribute('aria-description', 'Du nouveau depuis ta dernière visite');
    else button.removeAttribute('aria-description');
  }
  // Téléphone : en descendant dans une page, la barre devient une fine rangée d'icônes ; elle revient en remontant.
  {
    let lastY = window.scrollY, slim = false, ticking = false;
    const phone = () => root.dataset.format !== 'tablet';
    const update = () => {
      ticking = false;
      const y = window.scrollY, delta = y - lastY;
      const bottom = y + innerHeight >= document.documentElement.scrollHeight - 40;
      let next = slim;
      if (!phone() || y < 80 || root.dataset.sidebarOpen === 'true') next = false;
      else if (delta > 6) next = true;
      else if (delta < -6 || bottom) next = false;
      if (Math.abs(delta) > 6 || y < 80) lastY = y;
      if (next !== slim) { slim = next; root.toggleAttribute('data-dock-slim', slim); }
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, {passive: true});
    // Changer de page remet la barre entière.
    navDock.addEventListener('click', () => { slim = false; lastY = window.scrollY; root.removeAttribute('data-dock-slim'); });
  }
  function openViewChoice(choice) {
    const view = choice.dataset.viewChoice;
    if (choice.dataset.balancesView) balancesStart = choice.dataset.balancesView;
    if (view === 'reading') resumeCurrentBook(choice);
    else if (view === 'all' && choice.closest('[data-nav-dock]') && (inLibraryCatalogue() ? !other.hidden : libraryPlace)) returnToLibrary();
    else if (catalogues.has(view)) {
      // Une page du menu montre tout ce que le menu annonce : un filtre laissé ailleurs ne la vide pas.
      if (countFilters(applied)) applyFilters(emptyFilters());
      openCatalogue(view);
    }
    else if (view === 'decouverte' && choice.dataset.decouverteTab) {
      setScope(view);
      discoveryPage.setTab(choice.dataset.decouverteTab);
    } else if (view === 'home' || view === 'decouverte') setScope(view);
    else if (libraryLists[view]) openLibraryList(view);
    else openSecondary(view, null, choice);
  }
  sidebar.addEventListener('click', event => {
    if (event.target.closest('[data-menu-page], [data-sb-key], [data-profile-year], [data-sx-chip]')) setSidebarOpen(false);
  });
  // Bilans : garder la vue (année, mois, liste…) d'une ouverture à l'autre, et y revenir après un livre ouvert depuis là.
  const balancesState = {};
  let balancesStart = null;
  let balancesReturn = null;
  let balancesRestoring = false;
  function returnFromSecondary() {
    if (balancesReturn) {
      const {top, focusId} = balancesReturn;
      balancesReturn = null;
      libraryBookReturn = null;
      catalogueReturn = null;
      balancesRestoring = true;
      openSecondary('balances', null, sidebarToggle);
      balancesRestoring = false;
      window.scrollTo({top, behavior: 'instant'});
      const target = focusId && document.getElementById(focusId);
      if (target) target.focus({preventScroll: true});
      return;
    }
    markBottomPage('home');
    dismissImport();
    other.hidden = true;
    const libraryReturn = libraryBookReturn;
    libraryBookReturn = null;
    if (catalogues.has(scope)) {
      renderContent();
      const originalBook = catalogueReturn?.bookId
        ? document.getElementById(`${inLibraryCatalogue() && search.value.trim() ? 'library' : 'catalogue'}-book-${catalogueReturn.bookId}`) : null;
      const railBook = libraryReturn?.id?.startsWith('carousel-cover-') ? document.getElementById(libraryReturn.id) : null;
      const target = railBook ?? originalBook ?? (catalogueReturn?.bookId ? (inLibraryCatalogue() ? search : catalogueSearch) : restoreFocus) ?? catalogueBack;
      window.scrollTo({top: catalogueReturn?.top ?? 0, behavior: 'auto'});
      if (target.isConnected && !target.closest('[hidden], [inert]')) target.focus({preventScroll: true});
      else (inLibraryCatalogue() ? search : catalogueBack).focus({preventScroll: true});
      catalogueReturn = null;
      return;
    }
    if (libraryReturn) {
      renderContent();
      window.scrollTo({top: libraryReturn.top, behavior: 'instant'});
      const target = (libraryReturn.id && document.getElementById(libraryReturn.id)) || restoreFocus;
      const fallback = search.closest('[hidden]') ? sidebarToggle : search;
      (target?.isConnected && !target.closest('[hidden], [inert]') ? target : fallback).focus({preventScroll: true});
      return;
    }
    syncCatalogueView();
    refreshSidebarPage();
    if (restoreFocus?.closest('[hidden], [inert]')) restoreFocus = sidebarToggle;
    (restoreFocus ?? sidebarToggle).focus({preventScroll: true});
  }
  galleryBack.addEventListener('click', () => {
    const {tab, mode, favorite, top} = carouselReturn;
    setScope(tab);
    selectCatalogueMode(mode);
    favoritesOnly = favorite;
    renderContent();
    window.scrollTo({top, behavior: 'auto'});
    const returnControl = libraryCarousel.hidden
      ? libraryTabs.find(button => button.dataset.libraryScope === tab) : carouselOpen;
    returnControl.focus({preventScroll: true});
  });
  catalogueBack.addEventListener('click', () => {
    if (!other.hidden && other.dataset.view === 'balances' && (balancesApi?.view === 'books' || balancesApi?.inSuccesFamily)) {
      balancesApi.back();
      return;
    }
    if (!other.hidden && other.dataset.view === 'settings' && settingsApi && settingsApi.page !== 'home') {
      settingsApi.back();
      return;
    }
    if (!other.hidden) {
      returnFromSecondary();
      return;
    }
    if (folderTrail.length) {
      returnFromFolder();
      return;
    }
    const category = selectedGenre?.name;
    if (!category && catalogueFrom !== 'home' && catalogueFrom !== scope) { openCatalogue(catalogueFrom); return; }
    returnHome();
    if (category) window.scrollTo({top: categoryReturnTop, behavior: 'auto'});
    const card = category && all('[data-genre]', grid).find(item => item.dataset.genre === category);
    (card || sidebarToggle).focus({preventScroll: true});
  });
  find('[data-catalogue-search-form]').addEventListener('submit', event => event.preventDefault());
  catalogueSearch.addEventListener('input', () => {
    updateCatalogueMode();
    renderCatalogue();
  });
  for (const clear of all('[data-clear-catalogue-search]')) {
    clear.addEventListener('click', () => {
      catalogueSearch.value = '';
      catalogueSearch.dispatchEvent(new Event('input'));
      catalogueSearch.focus({preventScroll: true});
    });
  }
  for (const clear of all('[data-clear-result-filters]')) {
    clear.addEventListener('click', () => {
      favoritesOnly = false;
      applyFilters(emptyFilters());
      (inLibraryCatalogue() || catalogueView.hidden ? search : catalogueSearch).focus({preventScroll: true});
    });
  }
  scrollTopButton.addEventListener('click', () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
  });
  window.addEventListener('scroll', updateScrollTop, {passive: true});
  window.addEventListener('resize', updateScrollTop);
  search.addEventListener('input', () => { drawFirst = inLibraryCatalogue(); renderContent(); });
  for (const clear of all('[data-clear-search]')) {
    clear.addEventListener('click', () => { search.value = ''; renderContent(); search.focus({preventScroll: true}); });
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (activeLibraryTab === tab.dataset.libraryTab) return;
      activeLibraryTab = tab.dataset.libraryTab;
      renderContent();
      savePreferences().catch(showStorageError);
    });
  }
  listAccess.addEventListener('click', () => openCatalogue(activeLibraryTab));
  find('[data-browse-from-favorites]').addEventListener('click', () => openLibraryList('all'));

  const title = find('.title-with-initial');
  const initialLetter = find('.title-initial', title);
  const baseline = find('[data-baseline-b]', title);
  function fitTitleLetter() {
    const height = baseline.getBoundingClientRect().top - initialLetter.getBoundingClientRect().top;
    if (height > 0) title.style.setProperty('--title-initial-height', `${height}px`);
  }
  const tablet = window.matchMedia('(min-width: 650px) and (min-height: 500px)');
  function resizeLibrary() {
    root.dataset.format = tablet.matches ? 'tablet' : 'phone';
    fitTitleLetter();
  }
  tablet.addEventListener('change', resizeLibrary);
  resizeLibrary();
  if (globalThis.ResizeObserver) new ResizeObserver(fitTitleLetter).observe(title);
  document.fonts?.ready.then(fitTitleLetter);

  const exitConfirm = find('[data-exit-confirm]');
  const exitDismiss = find('[data-exit-dismiss]');
  find('[data-exit-trigger]').addEventListener('click', () => {
    exitConfirm.hidden = false;
    exitDismiss.textContent = 'Annuler';
    exitDialog.showModal();
  });
  exitDismiss.addEventListener('click', () => exitDialog.close());
  exitConfirm.addEventListener('click', async () => {
    storage.endSession?.();
    // La copie de l'app reste sur l'appareil (elle ne contient aucune donnée) : sans elle, l'app ne s'ouvre plus hors connexion.
    await compteLecture.logout();
  });
  function updateStoredLibrary(library) {
    const byId = new Map(books.map(book => [book.id, book]));
    const updated = library.books.filter(book => !exampleBookIds.has(book.id)).map(book => {
      const existing = byId.get(book.id);
      if (!existing) return book;
      for (const key of Object.keys(existing)) if (!(key in book)) delete existing[key];
      return Object.assign(existing, book);
    });
    books.splice(0, books.length, ...updated);
    replaceLibraryFolders(library.folders ?? []);
    options.author = sorted(unique(books.map(book => book.author).filter(Boolean)));
    options.trope = sorted(unique(books.flatMap(book => book.tropes)));
  }

  function openLibraryList(view) {
    setScope(view);
    applyFilters(emptyFilters());
    (inLibraryRoot() ? libraryTabs.find(tab => tab.dataset.libraryScope === scope) : catalogueBack).focus({preventScroll: true});
  }

  renderContent();
  refreshIcons();
  warmCoverThumbs();
  releaseWatch.start();
  delete root.dataset.storageState;
  toolbar.inert = false;
  const syncStatus = find('[data-library-sync-status]');
  // Barre latérale : un point près du prénom dit si tout est à jour ; son texte s'affiche au toucher.
  const syncDot = find('[data-sync-dot]', sidebar);
  const syncText = find('[data-sync-text]', sidebar);
  let syncState = 'synced', lastSync = Date.now(), syncHide = 0;
  // Changements refusés par le serveur et gardés sur cet appareil : le point du menu et Réglages › Compte le disent.
  let asideCount = 0;
  async function countAside() { asideCount = (await storage.aside?.().catch(() => []) ?? []).length; showSync(); }
  void countAside();
  const since = () => {
    const minutes = Math.round((Date.now() - lastSync) / 60000);
    return minutes < 1 ? 'à l’instant' : minutes < 60 ? `il y a ${minutes} min` : `il y a ${Math.round(minutes / 60)} h`;
  };
  const syncLabel = () => syncState === 'offline' ? 'Hors connexion · tes changements seront envoyés plus tard'
    : syncState === 'unavailable' ? (compteLecture.deviceOnly ? 'Lecture sans connexion · connecte-toi dans Réglages › Compte pour tout synchroniser'
      : 'Serveur indisponible · tes changements seront envoyés à son retour')
    : syncState === 'pending' ? 'Synchronisation en attente…'
    : syncState === 'online-only' ? 'Stockage de cet appareil indisponible'
    : asideCount ? `${asideCount > 1 ? `${asideCount} changements refusés` : 'Un changement refusé'} par le serveur · Réglages › Compte` : `Tout est à jour · ${since()}`;
  // Bulle à côté du point, sur la ligne du prénom : quelques mots seulement.
  const syncShort = () => syncState === 'offline' ? 'Hors connexion'
    : syncState === 'unavailable' ? (compteLecture.deviceOnly ? 'Sans connexion' : 'Serveur indisponible')
    : syncState === 'pending' ? 'En attente…'
    : syncState === 'online-only' ? 'Stockage indisponible' : asideCount ? `${asideCount} en attente` : `À jour · ${since()}`;
  function showSync(state) {
    if (state) syncState = state;
    if (syncState === 'synced' && state) lastSync = Date.now();
    syncDot.dataset.state = syncState === 'synced' && asideCount ? 'aside' : syncState;
    syncDot.setAttribute('aria-label', syncLabel());
    if (!syncText.hidden) syncText.textContent = syncShort();
  }
  syncDot.addEventListener('click', () => {
    clearTimeout(syncHide);
    syncText.textContent = syncShort();
    syncText.hidden = !syncText.hidden;
    if (!syncText.hidden) syncHide = setTimeout(() => { syncText.hidden = true; }, 3500);
  });
  setTimeout(() => storage.warmDrive?.(), 3000);
  // L'objectif de l'année en cours est rangé une fois, quand les réglages des autres appareils sont arrivés.
  setTimeout(() => { if (rememberYearGoals()) storage.putPreferences({yearGoals}).catch(() => {}); }, 20000);
  storage.subscribe?.((state, library) => {
    if (state === 'arrangement-conflict') {
      announce('Un dossier ou un livre a changé sur un autre appareil. La bibliothèque a été actualisée.');
      return;
    }
    if (state === 'aside') {
      announce('Un changement a été refusé par le serveur. Il est gardé dans Réglages, Compte.');
      void countAside();
      return;
    }
    showSync(state);
    syncStatus.hidden = state === 'synced';
    syncStatus.textContent = state === 'offline' ? 'Hors connexion'
      : state === 'unavailable' ? (compteLecture.deviceOnly ? 'Sans connexion' : 'Serveur indisponible')
      : state === 'pending' ? 'Synchronisation en attente'
      : state === 'online-only' ? 'Lecture en ligne · Le stockage de cet appareil est indisponible.' : '';
    settingsApi?.sync();
    if (!library) return;
    updateStoredLibrary(library);
    document.dispatchEvent(new Event('elp:bibliotheque-a-jour'));
    const preferencesChanged = applySharedPreferences(library.preferences);
    if (preferencesChanged) renderProfileYear();
    refreshSuccesAccess();
    if (preferencesChanged && !other.hidden && other.dataset.view === 'settings') settingsApi?.refresh();
    warmCoverThumbs();
    if (openWindow === 'remove') renderRemovalItems();
    if (other.hidden && !root.hasAttribute('data-book-open')) renderContent();
    else if (root.dataset.sidebarOpen === 'true') renderSidebarCounts();
  });
  if (typeof createReadingStorage === 'function' && 'serviceWorker' in navigator && navigator.onLine) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
  // App installée : demander à l'appareil de ne pas effacer la bibliothèque et les livres gardés quand la place manque.
  if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => {});
  // Bouton Retour d'Android (retour.js) : les boutons de retour de l'app, du dessus vers le dessous.
  import('./retour.js?v=lot-5').then(({mountBack}) => {
    const press = selector => shown => {
      const button = [...document.querySelectorAll(selector)].find(shown);
      button?.click();
      return Boolean(button);
    };
    mountBack({
      atHome: () => scope === 'home' && other.hidden && !root.hasAttribute('data-book-open') && !openWindow,
      layers: '.sidebar-layer, .nav-choice, .search-bookmark, [role="dialog"][aria-modal="true"]',
      steps: [
        press('.elp-annee .close'),
        press('[data-recap-back]'),
        press('[data-reader-rail-toggle][aria-expanded="true"]'),
        // Dans la liseuse, le bouton de sortie peut être caché avec les barres.
        () => {
          const exit = find('[data-reader-exit]');
          if (!exit || exit.closest('[hidden]') || !exit.checkVisibility?.()) return false;
          exit.click();
          return true;
        },
        press('[data-add-paper-back]'), press('#elp-add-book .ep-close'),
        press('[data-book-home]'), press('[data-library-gallery-back]'), press('[data-catalogue-back]'),
        () => { returnHome(); return true; },
      ],
    });
  }).catch(() => {});
}
// Page rechargée : les entrées ajoutées pour le bouton Retour (retour.js) ne servent plus.
if (history.state?.elp) history.go(-history.state.elp);
compteLecture.start(() => activateLibrary(document.getElementById('bibliotheque-app')).catch(() => {
  document.querySelector('[data-storage-loading]').hidden = true;
  const notice = document.querySelector('[data-storage-alert]');
  notice.hidden = false;
  notice.textContent = 'La bibliothèque n’a pas pu s’ouvrir. Recharge cette page pour réessayer.';
}));
