import { robotnik } from './robotnik.mjs'; const f = robotnik((m, p) => postMessage(m, p)); onmessage = (e) => f(e.data);
