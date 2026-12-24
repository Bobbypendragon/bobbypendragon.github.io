// Pictures the 3D is painted with (light maps, grain). Each .webp also ships as a small script holding its bytes
// (.pic.js, made by _tools/pictures.py), because the browser only decodes a picture in the background when it is given the
// bytes; from an <img> it decodes on the page and freezes it, up to a third of a second for a large light map.
export async function picture( url, options ) { // url: 'models/x.webp?v=...', from the site's root
	const { default: text } = await import( new URL( '../' + url.replace( '.webp', '.pic.js' ), import.meta.url ).href );
	let bytes = Uint8Array.fromBase64?.( text ); // quick where the browser has it
	if ( ! bytes ) {
		const bin = atob( text );
		bytes = new Uint8Array( bin.length );
		for ( let i = 0; i < bin.length; i ++ ) bytes[ i ] = bin.charCodeAt( i );
	}
	return createImageBitmap( new Blob( [ bytes ], { type: 'image/webp' } ), options );
}
// Put a sharper picture into a texture that is already on show.
export function sharpen( renderer, texture, image ) {
	texture.dispose(); // its size changes, so the old one goes first
	texture.image?.close?.();
	texture.image = image;
	texture.needsUpdate = true;
	renderer.initTexture( texture );
}
