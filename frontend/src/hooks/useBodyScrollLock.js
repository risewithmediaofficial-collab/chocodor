import { useEffect } from 'react'

let activeLockCount = 0
let savedStyles = null

/**
 * Custom hook to lock body, html, and admin shell scrolling when any modal or drawer is open.
 * Reference-counted so nested modals don't prematurely unlock background scroll.
 */
export function useBodyScrollLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return

    if (activeLockCount === 0) {
      savedStyles = {
        bodyOverflow: document.body.style.overflow,
        htmlOverflow: document.documentElement.style.overflow,
        bodyOverscroll: document.body.style.overscrollBehavior,
        htmlOverscroll: document.documentElement.style.overscrollBehavior,
        bodyPaddingRight: document.body.style.paddingRight,
      }

      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
      }

      document.body.style.overflow = 'hidden'
      document.documentElement.style.overflow = 'hidden'
      document.body.style.overscrollBehavior = 'none'
      document.documentElement.style.overscrollBehavior = 'none'
      document.body.classList.add('modal-open')
      document.documentElement.classList.add('modal-open')
    }

    activeLockCount += 1

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1)
      if (activeLockCount === 0 && savedStyles) {
        document.body.style.overflow = savedStyles.bodyOverflow
        document.documentElement.style.overflow = savedStyles.htmlOverflow
        document.body.style.overscrollBehavior = savedStyles.bodyOverscroll
        document.documentElement.style.overscrollBehavior = savedStyles.htmlOverscroll
        document.body.style.paddingRight = savedStyles.bodyPaddingRight
        document.body.classList.remove('modal-open')
        document.documentElement.classList.remove('modal-open')
        savedStyles = null
      }
    }
  }, [isLocked])
}
