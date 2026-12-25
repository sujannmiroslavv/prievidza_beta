// Slucky motorov sa pocitaju mimo hlavneho vlakna, aby hra pri nasadnuti neskubla.
import { ENG, render } from "./engine.js";
onmessage = ({ data: { kind, sr, sec } }) => {
  const S = ENG[kind],
    L = S.rpm.map((r) => [0, 1].map((q) => render(S, r, q, sr, sec)));
  postMessage({ kind, L }, L.flat().map((a) => a.buffer));
};
