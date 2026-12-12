import { fitFrames } from './frames';

/**
 * Fit to the usable stage, excluding unscaled frame chrome and the floating
 * toolbar that overlays the bottom of the stage.
 *
 * @param {Array}       frames Preview frames.
 * @param {HTMLElement} stage  Canvas scroll container.
 * @return {number} Zoom percentage.
 */
export function fitViewport( frames, stage ) {
	const toolbar = stage.parentElement.querySelector(
		'.pigment-floating-tools'
	);
	const height = toolbar
		? Math.min(
				stage.clientHeight,
				toolbar.getBoundingClientRect().top -
					stage.getBoundingClientRect().top
			)
		: stage.clientHeight;
	const chrome = Math.max(
		0,
		...Array.from(
			stage.querySelectorAll( '.pigment-frame-bar' ),
			( header ) => header.offsetHeight
		)
	);
	return fitFrames( frames, stage.clientWidth, height - chrome - 8 );
}
