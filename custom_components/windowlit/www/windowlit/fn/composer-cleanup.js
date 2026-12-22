// EffectComposer owns its buffers and copy pass. The scene owns the AO pass.
export function disposeComposer(composer, bloom, output) {
  bloom?.dispose();
  output?.dispose();
  composer.dispose();
}
