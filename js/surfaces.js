// Grain for the board's surfaces: brick courses on brick, planks on wood, mottle on stone, blades on grass, clumps on
// leaves, grit on asphalt, rows on roof tiles, ripples on water, and the sky's reflection sliding across glass.
//
// bake.py splits the board into one mesh per kind of surface (<name>-brick, <name>-detail-wood ...). Each gets its
// usual flat material plus a small greyscale texture (web/textures), laid on in world space from whichever side the
// face looks: walls take it upright, floors and roofs from above. The texture only darkens or lightens the colour a
// little around its own, so the baked light and the palette stay as they were.

import { NoColorSpace, RepeatWrapping, TextureLoader, Vector3 } from './vendor/three/three.module.js';

// wall texture, floor texture, metres per tile on walls and on floors, strength
const KINDS = {
	stone: [ 'stone', 'stone', 1.4, 1.4, 0.07 ],
	brick: [ 'brick', 'stone', 1.04, 1.4, 0.26 ],
	wood: [ 'wood', 'wood', 1.2, 1.2, 0.2 ],
	grass: [ 'grass', 'grass', 2.0, 2.0, 0.2 ],
	leaf: [ 'leaf', 'leaf', 1.1, 1.1, 0.3 ],
	asphalt: [ 'asphalt', 'asphalt', 2.0, 2.0, 0.2 ],
	tiles: [ 'tiles', 'tiles', 1.0, 1.0, 0.3 ],
	water: [ 'water', 'water', 3.0, 3.0, 0.22 ],
	glass: null,
};

export const surfaceOf = ( name ) => ( name.match( /-(stone|brick|wood|grass|leaf|asphalt|tiles|water|glass)$/ ) || [] )[ 1 ];

let loader, maxAniso = 1;
const textures = {};
function texture( name ) {
	if ( ! textures[ name ] ) {
		const t = loader.load( `textures/${ name }.webp` );
		t.wrapS = t.wrapT = RepeatWrapping;
		t.colorSpace = NoColorSpace;
		t.anisotropy = maxAniso;
		textures[ name ] = t;
	}
	return textures[ name ];
}

export function initSurfaces( renderer ) {
	loader = new TextureLoader();
	maxAniso = renderer.capabilities.getMaxAnisotropy();
}

const VERTEX_HEAD = 'varying vec3 vSurfPos;\n';
const FRAGMENT_HEAD = `varying vec3 vSurfPos;
#ifdef SURF_TEX
uniform sampler2D surfWall;
uniform sampler2D surfFloor;
uniform vec3 surfScale;
#endif
`;
const FRAGMENT_BODY = `
	vec3 sN = abs( normalize( cross( dFdx( vSurfPos ), dFdy( vSurfPos ) ) ) );
	#ifdef SURF_TEX
	float sD = sN.y > 0.6 ? texture2D( surfFloor, vSurfPos.xz / surfScale.y ).r
		: texture2D( surfWall, ( sN.x > sN.z ? vSurfPos.zy : vSurfPos.xy ) / surfScale.x ).r;
	diffuseColor.rgb *= 1.0 + ( sD - 0.5 ) * 2.0 * surfScale.z;
	#endif
	#ifdef SURF_GLASS
	float sH = fract( ( vSurfPos.x - vSurfPos.z ) * 0.11 + vSurfPos.y * 0.07 );
	float sBand = smoothstep( 0.0, 0.05, sH ) * smoothstep( 0.3, 0.2, sH ) + 0.5 * smoothstep( 0.48, 0.5, sH ) * smoothstep( 0.56, 0.54, sH );
	vec3 sSky = mix( vec3( 0.82, 0.91, 1.0 ), vec3( 1.0 ), clamp( vSurfPos.y / 14.0, 0.0, 1.0 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, sSky, sN.y > 0.6 ? 0.08 : 0.06 + 0.22 * sBand );
	#endif
`;

// Give a board material the grain of its kind of surface.
export function applySurface( material, kind ) {
	if ( ! ( kind in KINDS ) ) return;
	const spec = KINDS[ kind ];
	material.defines = { ...( material.defines || {} ), [ spec ? 'SURF_TEX' : 'SURF_GLASS' ]: '' };
	const uniforms = spec ? {
		surfWall: { value: texture( spec[ 0 ] ) },
		surfFloor: { value: texture( spec[ 1 ] ) },
		surfScale: { value: new Vector3( spec[ 2 ], spec[ 3 ], spec[ 4 ] ) },
	} : {};
	material.onBeforeCompile = ( shader ) => {
		Object.assign( shader.uniforms, uniforms );
		shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace(
			'#include <project_vertex>',
			'#include <project_vertex>\n\tvSurfPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'
		);
		shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace(
			'#include <color_fragment>',
			'#include <color_fragment>' + FRAGMENT_BODY
		);
	};
	material.customProgramCacheKey = () => 'surf-' + ( spec ? 'tex' : 'glass' );
}
