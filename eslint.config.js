import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'apps-script', 'public/**/*.json', 'public/**/*.html', 'public/**/*.css', 'public/fx3d/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // the games' plain scripts: only catch names that exist nowhere (Nov 30: a leftover "fort" broke Quiz Island's map).
    // Shared pieces are globals from other script tags: Kru, Kru* engines and the *Art drawings.
    files: ['public/**/*.js'],
    languageOptions: { ecmaVersion: 2020, sourceType: 'script', globals: { ...globals.browser, module: 'writable', Kru: 'readonly', XmasStage: 'readonly', KruIntro: 'readonly', KruRacing: 'readonly', KruMenu: 'readonly', KruQuiz: 'readonly', KruEnd: 'readonly', KruRoster: 'readonly', KruBonus: 'readonly', KruFx: 'readonly', KruPicker: 'readonly', KruScene: 'readonly', KruCorner: 'readonly', KruReveal: 'readonly', KruTitle: 'readonly', KruTitleGP: 'readonly', KruTitleQI: 'readonly', KruTitleRP: 'readonly', KruTitleTY: 'readonly', KruTitleBW: 'readonly', KruTitleBR: 'readonly', KruGraph: 'readonly', KruTitleTT: 'readonly', KruTitleWR: 'readonly', KruTitleNP: 'readonly', KruCards: 'readonly', KruBattle: 'readonly', KruWriting: 'readonly', KruPodium: 'readonly', KruFxArt: 'readonly', KruIntroIcons: 'readonly', KruQuizPics: 'readonly', KruGroups: 'readonly', KruLesson: 'readonly', FtArt: 'readonly', FtInit: 'readonly', FtPick: 'readonly', QIArt: 'readonly', XmasArt: 'readonly', TyphoonLogic: 'readonly', TyphoonArt: 'readonly', KruRelay: 'readonly', KruMini: 'readonly', KruDuels: 'readonly', KruDice: 'readonly', KruPlinko: 'readonly', PlinkoDraw: 'readonly', KruChain: 'readonly', KruPair: 'readonly', KruTQ: 'readonly', TQDuel: 'readonly', KruTilt: 'readonly', KruWords: 'readonly', KruBlitz: 'readonly', KruMatch: 'readonly', KruWave: 'readonly', KruTitleAU: 'readonly', AuctionLogic: 'readonly', AuctionArt: 'readonly' } },
    rules: { 'no-undef': ['error', { typeof: false }] },
  },
  {
    files: ['src/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
)
