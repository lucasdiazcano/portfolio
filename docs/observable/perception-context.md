# Perception context experiment
Public film, 132.000 seconds, original 1280x720 H.264 decoded to RGB.
Reproduce: `ffmpeg -ss 132 -i public/demos/documentary-engine-en.mp4 -frames:v 1 frame.png` then crop (190,129,1090,520) losslessly.
Sample A (full-frame center 440,428), B (730,370), both 60x36 native pixels.
All 2,160 pixels of each sample are exactly (95,95,95) in the decoded frame; the source film labels the pre-encode value 96.
The render-independent SVG mask fades only the surround. No image regeneration or alterations inside either sample. The optional bridge is exact RGB 95. The illustration demonstrates contextual lightness rather than measuring a person's percept.
Scientific reference: E. H. Adelson, Lightness Perception and Lightness Illusions (2000), https://web.mit.edu/9.35/www/archives/2020/vision/papers/lightness_review.pdf .
No new canvas, external code, video, or private project asset.
