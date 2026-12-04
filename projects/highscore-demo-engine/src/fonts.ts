// Inter is the HighScore interface typeface (SIL Open Font License), bundled locally so renders never need the network.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/inter/800-italic.css';
import '@fontsource/inter/900-italic.css';
import { continueRender, delayRender } from 'remotion';

if (typeof document !== 'undefined' && document.fonts) {
  const handle = delayRender('Loading Inter');
  const wanted = ['400 20px Inter', '600 20px Inter', '700 20px Inter', '800 20px Inter', '900 20px Inter', 'italic 800 20px Inter', 'italic 900 20px Inter'];
  Promise.all(wanted.map((f) => document.fonts.load(f)))
    .then(() => document.fonts.ready)
    .then(() => continueRender(handle))
    .catch(() => continueRender(handle));
}
