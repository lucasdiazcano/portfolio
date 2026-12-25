import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_PARAMETERS, angularIntensity, angularIntensityNormalized, constructiveAngle, destructiveAngle, envelopeZeroAngle, envelopeWidthNearAxisM, frameAt, fringeSpacingNearAxisM, fresnelNumber, illustrativeWavePhase, screenCoordinateM, screenIntensity, sinc, validateParameters } from '../src/features/observable/browserDiffraction.ts';
const close = (x, y, eps = 1e-10) => assert.ok(Math.abs(x - y) <= eps, `${x} ≠ ${y} within ${eps}`);
const full = { ...BASE_PARAMETERS, secondAmplitude: 1 };
test('sinc and first single-slit zeros, center, symmetry', () => {
    assert.equal(sinc(0), 1);
    close(sinc(1e-7), 1, 2e-15);
    close(angularIntensity(0, BASE_PARAMETERS), 1);
    for (const n of [-3, -2, -1, 1, 2, 3])
        close(angularIntensity(envelopeZeroAngle(n, BASE_PARAMETERS), BASE_PARAMETERS), 0, 1e-25);
    close(angularIntensity(.005, BASE_PARAMETERS), angularIntensity(-.005, BASE_PARAMETERS));
});
test('double slit amp, destructive and phase-order spacing', () => {
    assert.equal(angularIntensity(0, full), 4);
    assert.equal(angularIntensityNormalized(0, full), 1);
    for (let n = -3; n <= 3; n++) {
        const theta = destructiveAngle(n, full);
        close(angularIntensity(theta, full), 0, 1e-25);
        const phase = constructiveAngle(n, full);
        close(angularIntensity(phase, full), 4 * angularIntensity(phase, BASE_PARAMETERS));
        close(Math.sin(constructiveAngle(n + 1, full)) - Math.sin(phase), full.wavelengthNm / (1000 * full.separationUm));
    }
    // n=4 phase maximum coincides with first envelope zero since d/a=4.
    close(angularIntensity(constructiveAngle(4, full), full), 0, 1e-25);
    const partial = { ...full, secondAmplitude: .4 };
    const min = destructiveAngle(0, partial);
    close(angularIntensity(min, partial), .36 * angularIntensity(min, BASE_PARAMETERS));
    assert.ok(angularIntensity(min, partial) > 0);
});
test('dimensioned screen geometry and monotonic scales', () => {
    const x = screenCoordinateM(envelopeZeroAngle(1, full), full);
    close(x, 0.02444627046, 1e-8);
    close(screenIntensity(x, full), 0, 1e-25);
    close(fringeSpacingNearAxisM(full), .00611111111111111);
    close(envelopeWidthNearAxisM(full), .04888888888888889);
    assert.ok(envelopeWidthNearAxisM({ ...full, slitWidthUm: 30 }) > envelopeWidthNearAxisM(full));
    assert.ok(fringeSpacingNearAxisM({ ...full, separationUm: 250 }) < fringeSpacingNearAxisM(full));
    assert.ok(fringeSpacingNearAxisM({ ...full, wavelengthNm: 650 }) > fringeSpacingNearAxisM(full));
    assert.ok(fresnelNumber(full) < .02);
});
test('independent midpoint aperture quadrature of complex field', () => {
    const integrate = (theta, p, N = 4096) => {
        let re = 0, im = 0;
        const k = 2 * Math.PI * Math.sin(theta) / (p.wavelengthNm / 1000);
        for (const [center, weight] of [[-p.separationUm / 2, 1], [p.separationUm / 2, p.secondAmplitude]]) {
            for (let j = 0; j < N; j++) {
                const x = center + p.slitWidthUm * ((j + .5) / N - .5);
                re += weight * Math.cos(k * x) / N;
                im += weight * Math.sin(k * x) / N;
            }
        }
        return re * re + im * im;
    };
    for (const r of [0, .17, .61, 1])
        for (const theta of [-.037, -.014, .0007, .0031, .016, .029]) {
            const p = { ...full, secondAmplitude: r };
            close(integrate(theta, p), angularIntensity(theta, p), 2e-7);
        }
});
test('validated finite parameters, no grazing screen or inaccessible order', () => {
    for (const key of Object.keys(full)) {
        for (const value of [NaN, Infinity, -Infinity])
            assert.throws(() => validateParameters({ ...full, [key]: value }));
    }
    assert.throws(() => angularIntensity(NaN, full));
    assert.throws(() => angularIntensity(Math.PI, full));
    assert.throws(() => screenIntensity(Infinity, full));
    assert.throws(() => screenCoordinateM(Math.PI / 2, full));
    assert.throws(() => validateParameters({ ...full, separationUm: 20 }));
    assert.throws(() => validateParameters({ ...full, secondAmplitude: 1.1 }));
    assert.equal(constructiveAngle(1000, full), null);
    assert.throws(() => envelopeZeroAngle(0, full));
    assert.throws(() => illustrativeWavePhase(0, 0, 0));
});
test('six beats, continuous exact boundary parameters and far-field validity', () => {
    for (let t = 0; t <= 60; t += .1) {
        const { parameters: p } = frameAt(t);
        validateParameters(p);
        assert.ok(fresnelNumber(p) < .02);
    }
    for (const t of [10, 20, 30, 40, 50]) {
        const a = frameAt(t - 1e-6).parameters, b = frameAt(t + 1e-6).parameters;
        for (const k of Object.keys(a))
            close(a[k], b[k], 1e-8);
    }
    assert.equal(frameAt(0).beat.start, 0);
    assert.equal(frameAt(60).beat.start, 50);
    assert.equal(frameAt(18).parameters.slitWidthUm, 35);
    assert.equal(frameAt(20).parameters.secondAmplitude, 0);
    assert.equal(frameAt(28).parameters.secondAmplitude, 1);
    assert.equal(frameAt(38).parameters.separationUm, 210);
    assert.equal(frameAt(48).parameters.wavelengthNm, 650);
});
