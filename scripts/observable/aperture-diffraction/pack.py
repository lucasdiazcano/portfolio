"""Exact ideal Airy shape screens for all 25 existing aperture slider values.
Public-only assets; no same-light variants in public manifest."""
from airy import *
def main():
    data={'wavelengthNm':LAM*1e9,'eflMm':EFL*1000,'bflMm':BFL*1000,'radialStepUm':.05,'radialSamples':241,'cases':[]}
    h=brentq(lambda u:float(amp(u)**2)-.5,.001,JZERO,xtol=1e-14)
    extent=12e-6;q=np.linspace(-extent,extent,601);X,Y=np.meshgrid(q,q);rr=np.hypot(X,Y)
    r=np.linspace(0,extent,241)
    for radius_mm in np.arange(3.,15.01,.5):
        a=radius_mm*1e-3;scale=LAM*EFL/(2*np.pi*a);u=r/scale
        name=f'airy-{radius_mm:g}-shape.webp'
        path=HERE/name;actual=image(intensity(rr,a));actual.save(path,lossless=True,method=6)
        assert np.array_equal(np.asarray(actual),np.asarray(Image.open(path).convert('RGB')))
        data['cases'].append({'apertureRadiusMm':float(radius_mm),'image':name,'extentUm':24.,'firstZeroUm':float(JZERO*scale*1e6),'fwhmDiameterUm':float(2*h*scale*1e6),'encircledAtFirstZero':float(encircled(JZERO)),'relativeThroughput':float((a/.015)**2),'relativeCenterIntensity':float((a/.015)**4),'intensity':np.round(intensity(r,a),9).tolist(),'encircled':np.round(encircled(u),9).tolist()})
    assert len(data['cases'])==25
    out=HERE/'apertureDiffractionData.json';out.write_text(json.dumps(data,separators=(',',':'))+'\n')
    print('assets',sum((HERE/x['image']).stat().st_size for x in data['cases']),'json',out.stat().st_size,'sha256',hashlib.sha256(out.read_bytes()).hexdigest())
if __name__=='__main__':main()
