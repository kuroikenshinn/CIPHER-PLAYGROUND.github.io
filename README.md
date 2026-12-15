# Cipher Playground

[![CI](https://github.com/KULLANICI_ADI/cipher-playground/actions/workflows/ci.yml/badge.svg)](https://github.com/KULLANICI_ADI/cipher-playground/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-red)
![Dependencies](https://img.shields.io/badge/dependencies-0-white)

A small, tested, dependency-free JavaScript library of classic ciphers and encodings, plus a browser playground to try them out. The same code runs in the browser and in Node.js.

Error solver: "Failed to load the cipher list. Make sure that src/ciphers.js and src/app.js are located in the src/ directory."

## Ciphers

| Cipher | Parameters | Notes |
|--------|------------|-------|
| Caesar | shift (-25 to 25) | Preserves case and non-letters |
| ROT13 | none | Self-inverse |
| Atbash | none | Reverses the alphabet |
| Vigenère | key (letters) | Key only advances on letters |
| Rail Fence | rails (2 to 20) | Works on any characters |
| Affine | a, b | `a` must be coprime to 26, validated |
| Base64 | none | UTF-8 safe, own implementation, strict validation |
| Hex | none | UTF-8 bytes as space-separated hex |
| Binary | none | 8-bit groups |
| XOR | key (text) | Output is hex |

The playground also includes a **letter frequency chart** and a **Caesar brute-force view** that lists all 26 shifts, which makes it a handy tool for learning basic cryptanalysis.

## Use as a library

```js
const Ciphers = require("./src/ciphers.js");

Ciphers.byId("caesar").encode("HELLO", { shift: 3 });          // "KHOOR"
Ciphers.byId("vigenere").encode("ATTACKATDAWN", { key: "LEMON" }); // "LXFOPVEFRNHR"
Ciphers.byId("base64").decode("SGVsbG8=");                      // "Hello"

Ciphers.letterFrequency("Hello");   // { counts, total, percent }
Ciphers.bruteForceCaesar("KHOOR");  // [{ shift: 0, text: "KHOOR" }, ...]
```

Invalid input (bad key, malformed Base64, out-of-range numbers) throws an `Error` with a readable message instead of returning garbage.

## Run the playground

Open `index.html` in a browser. There is no build step. To host it for free, enable GitHub Pages (**Settings > Pages**, branch `main`, root folder).

## Tests

```bash
npm test
```

Uses the built-in Node.js test runner, so there is nothing to install. The suite has 20 tests covering known vectors from the literature (for example Vigenère `ATTACKATDAWN` with key `LEMON`, Affine `AFFINECIPHER`, Rail Fence `WEAREDISCOVEREDFLEEATONCE`), round trips for every cipher, UTF-8 handling, and error cases. GitHub Actions runs them on Node 18, 20 and 22 for every push and pull request.

## Project structure

```
src/ciphers.js           cipher registry and helpers (browser + Node)
src/app.js               playground UI, generated from the registry
test/ciphers.test.js     test suite
.github/workflows/ci.yml continuous integration
index.html, style.css    playground page
```

## Add a new cipher

Every cipher is one object in the registry in `src/ciphers.js`:

```js
{
  id: "myCipher",
  name: "My Cipher",
  description: "What it does.",
  params: [{ id: "key", label: "Key", type: "text", default: "abc" }],
  encode: (text, params) => /* ... */,
  decode: (text, params) => /* ... */
}
```

The playground builds its dropdown and parameter inputs from this list, and the round-trip test picks it up automatically. Add a known-vector test next to the others and you are done.

## Disclaimer

These are classic and educational ciphers. None of them is secure, so do not use them to protect real data.

## License

MIT. See [LICENSE](LICENSE).
