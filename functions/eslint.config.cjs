// functions/eslint.config.cjs
module.exports = [
  {
    files: ["**/*.js"],
    ignores: ["node_modules/**", "lib/**"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
    },
    rules: {
      "no-unused-vars": "warn",
      "no-undef": "off",
      "no-console": "off",
    },
  },
];
