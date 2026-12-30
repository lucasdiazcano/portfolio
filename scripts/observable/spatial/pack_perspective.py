"""Pack verified native perspective images and their exact public/generated manifest."""
import hashlib,json,subprocess,sys
from pathlib import Path
from PIL import Image
if len(sys.argv)!=4:raise SystemExit("usage: pack_perspective.py native_dir face_mask_dir target_repo")
native,masks,repo=map(lambda p:Path(p).resolve(),sys.argv[1:])
manifest=json.loads((native/"projection.json").read_text())
assert manifest==json.loads((masks/"projection.json").read_text()),"Camera metadata differs between native RGB and mask pass"
metrics=json.loads(subprocess.check_output([sys.executable,str(Path(__file__).with_name("verify_perspective.py")),str(masks)]))
public=repo/"public/observable/perspective";public.mkdir(parents=True,exist_ok=True)
generated=repo/"src/features/observable/generated";generated.mkdir(parents=True,exist_ok=True)
hashes={}
for f in (24,50,85):
    source=native/f"{f:02d}.png";dest=public/f"{f}.webp"
    image=Image.open(source).convert("RGB")
    assert image.size==(manifest["width"],manifest["height"])
    image.save(dest,"WEBP",quality=90,method=6)
    hashes[str(f)]=hashlib.sha256(dest.read_bytes()).hexdigest()
manifest.update(image_sha256=hashes,face_mask_metrics=metrics,
    render_engine="Blender 4.3.2 Cycles CPU",view_transform="AgX",fixed_seed=1729,dof=False,motion_blur=False,
    marker_face_mask_method="separate same geometry native RGB emission ID, linear area-equivalent diameter and centroid")
payload=json.dumps(manifest,indent=2)+"\n"
(public/"metrics.json").write_text(payload)
(generated/"perspective.json").write_text(payload)
