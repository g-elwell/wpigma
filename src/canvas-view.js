import { useLayoutEffect, useRef } from '@wordpress/element';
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

/**
 * Fit once per mounted canvas, when it first has a measurable viewport.
 * Later layout changes must not undo manual navigation.
 *
 * @param {Object}   stage   Canvas element ref.
 * @param {Array}    frames  Preview frames.
 * @param {boolean}  enabled Whether canvas mode is available.
 * @param {Function} onFit   Receives the initial zoom.
 */
export function useInitialCanvasFit( stage, frames, enabled, onFit ) {
	const fitted = useRef( false );
	useLayoutEffect( () => {
		const node = stage.current;
		if ( fitted.current || ! enabled || ! node ) {
			return;
		}
		const fit = () => {
			if ( fitted.current || ! node.clientWidth || ! node.clientHeight ) {
				return;
			}
			fitted.current = true;
			if ( frames.length ) {
				onFit( fitViewport( frames, node ) );
			}
		};
		fit();
		if ( ! fitted.current && window.ResizeObserver ) {
			const observer = new window.ResizeObserver( fit );
			observer.observe( node );
			return () => observer.disconnect();
		}
	}, [ stage, frames, enabled, onFit ] );
}
