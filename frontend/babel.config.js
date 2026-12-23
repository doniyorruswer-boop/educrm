module.exports = {
  presets: [
    '@vue/cli-plugin-babel/preset',
    '@babel/preset-typescript',
  ],
  overrides: [
    {
      // preset-typescript skips .vue by extension, so `<script setup lang="ts">` needs it switched on here
      test: /\.vue$/,
      presets: [
        ['@babel/preset-typescript', { allExtensions: true, onlyRemoveTypeImports: true }],
      ],
    },
  ],
}
