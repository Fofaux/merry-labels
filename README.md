# Merry Labels

A small installable app for Christmas-card address labels. Pick an Avery sheet, open a spreadsheet from Files, arrange the lines, and print a US Letter PDF at actual size.

Addresses are read in the browser. They are not uploaded, and there is no account.

## Add it to your Home Screen

1. Open the app in Safari on your iPhone or iPad.
2. Tap the Share button.
3. Tap **Add to Home Screen**.

It then opens full screen, like any other app. Your last label type and layout are remembered on that device.

## Print so the labels line up

In the print options, choose **100%** or **Actual size**. Turn off **Fit to Page**. A test page (boxes and numbers, no addresses) is there to hold up against a sheet of labels before you print the real ones.

You can also start partway across a sheet you have already used.

## Sheets

US Letter templates, with the size on the card in inches and millimetres:

| Number | Labels | Size |
| --- | --- | --- |
| 5160 and 8160, 5260, 5960, 18160 | 30 | 1″ × 2⅝″ |
| 5161 and 8161 | 20 | 1″ × 4″ |
| 5162 and 8162 | 14 | 1⅓″ × 4″ |
| 5163 and 8163 | 10 | 2″ × 4″ |
| 5164 and 8164 | 6 | 3⅓″ × 4″ |
| 5167 and 8167 | 80 | ½″ × 1¾″ |
| 5195 | 60 | ⅔″ × 1¾″ |
| 22805 | 24 squares | 1½″ × 1½″ |
| 5395 | 8 badges | 2⅓″ × 3⅜″ |

Margins and pitch follow Avery’s published template figures (Microsoft KB Q149153 for the classic address sheets and 5395, Avery blank template U-0093-01 for 5167, and the same 1¾″ row for 5195). Rounded table values that miss an 8.5″ sheet by a thousandth of an inch are stored as the exact fractions that tile US Letter. 22805 uses the template’s ½″ top margin, 0.78125″ side margin, and 1.7″ row pitch.

## Develop

```bash
npm install
npm run sample
npm run icons
npm test
npm run dev
```

`npm run test:e2e` builds the app and runs it in Playwright’s WebKit, once as an iPhone and once as an iPad in landscape.

The typefaces (Nunito, Libre Franklin, Libre Baskerville, Caveat) are SIL Open Font License. See `public/fonts/`.
