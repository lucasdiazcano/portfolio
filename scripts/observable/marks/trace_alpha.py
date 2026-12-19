"""Trace the silhouette of a high-resolution transparent mark, retaining counters."""
import math
import sys
from collections import defaultdict
from pathlib import Path
from PIL import Image


def simplify(points, epsilon):
    a, b = points[0], points[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    length = dx * dx + dy * dy

    def distance(p):
        t = min(1, max(0, ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / length)) if length else 0
        return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dy*t)

    i = max(range(1, len(points)-1), key=lambda j: distance(points[j]), default=0)
    if not i or distance(points[i]) <= epsilon:
        return [a, b]
    return simplify(points[:i+1], epsilon)[:-1] + simplify(points[i:], epsilon)


def trace(path):
    with Image.open(path) as im:
        if 'A' not in im.getbands() or im.width*im.height > 4_000_000:
            raise ValueError('Use a bounded alpha-channel source, not an arbitrary photograph')
        alpha = im.getchannel('A')
        width, height = alpha.size
        values = alpha.load()
    edges = defaultdict(set)
    for y in range(height):
        for x in range(width):
            if values[x,y] < 128:
                continue
            for dx,dy,a,b in (
                (0,-1,(x,y),(x+1,y)), (1,0,(x+1,y),(x+1,y+1)),
                (0,1,(x+1,y+1),(x,y+1)), (-1,0,(x,y+1),(x,y)),
            ):
                if not (0<=x+dx<width and 0<=y+dy<height) or values[x+dx,y+dy]<128:
                    edges[a].add(b)
    paths = []
    while edges:
        start = min(edges)
        current = start
        points = [start]
        while True:
            nxt = min(edges[current])
            edges[current].remove(nxt)
            if not edges[current]:
                del edges[current]
            points.append(nxt)
            if nxt == start:
                break
            current = nxt
        half = len(points)//2
        reduced = simplify(points[:half+1], 1.1)[:-1] + simplify(points[half:], 1.1)[:-1]
        if len(reduced)>3:
            paths.append('M'+' L'.join(f'{x},{y}' for x,y in reduced)+' Z')
    if not paths:
        raise ValueError('No valid silhouette')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}"><path fill="#001391" d="{" ".join(paths)}"/></svg>'


if __name__ == '__main__':
    Path(sys.argv[2]).write_text(trace(sys.argv[1]), encoding='utf-8')
