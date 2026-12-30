"""Verify exact native RGB centers in actual desktop Chromium SVG crop screenshots."""
import argparse,json
from pathlib import Path
from PIL import Image

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("screenshots",type=Path)
    args=parser.parse_args()
    source=Path(__file__).resolve().parents[1]/"public/observable/texture-filtering"
    report={}
    for method,name in (("mip","mip"),("anisotropic","aniso"),("reference","reference")):
        with Image.open(args.screenshots/f"crop-{name}-native.png") as im:
            actual=im.convert("RGB")
        with Image.open(source/f"pitch17-{method}.webp") as im:
            native=im.convert("RGB")
        assert native.size==(640,400)
        w,h=actual.size
        assert w>=100 and h>=100, "Use the desktop actual capture, not tiny resized evidence"
        count=0;highest=0
        for j in range(25):
            for i in range(25):
                # The selected native pixel and its neighboring cells may
                # contain the visible SVG measurement outline.
                if 11<=i<=13 and 11<=j<=13:
                    continue
                rgb=actual.getpixel((int((i+.5)*w/25),int((j+.5)*h/25)))
                expected=native.getpixel((308+i,8+j))
                diff=max(abs(a-b) for a,b in zip(rgb,expected));highest=max(highest,diff)
                count+=1
        assert count==616 and highest==0,(method,count,highest)
        report[method]={"display_size":[w,h],"checked_native_cells":count,"maximum_RGB_code_error":highest}
    print(json.dumps(report,indent=2))

if __name__=="__main__":
    main()
