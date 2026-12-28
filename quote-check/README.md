# Quote checking

The dependency-free module checks scholarship criteria against a profile. Import
`checkEligibility`, `hasQuote` or `validateMetadata` from `index.js`.

Rules must use a complete posting sentence or line and the complete set of
values in that sentence. The module recognizes a small set of explicit country,
course and year forms. Unsupported, conflicting or incomplete rules return
Unknown. Absent quotes refuse the check. This is a comparison aid and requires
confirmation with the scholarship provider.

Run `node quote-check/example.mjs` from the project root. Run
`node --test quote-check/quote-check.test.mjs` for the module tests.
