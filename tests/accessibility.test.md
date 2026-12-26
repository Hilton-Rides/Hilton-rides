# Accessibility Testing Guide

## Overview

This document provides manual testing procedures for verifying accessibility compliance across the Hilton-Rides platform.

## Test Environment Setup

### Required Tools

- Modern browser (Chrome, Firefox, Safari, Edge)
- Screen reader software (NVDA, JAWS, or VoiceOver)
- Keyboard (no mouse)
- Browser DevTools
- axe DevTools browser extension (optional)

### Test Browsers

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)

## Test Procedures

### 1. Semantic HTML Testing

**Objective:** Verify proper use of semantic HTML elements

**Steps:**

1. Open browser DevTools
2. Inspect the page structure
3. Verify presence of:
   - `<main>` element with id="main-content"
   - `<nav>` elements for navigation
   - `<header>` and `<footer>` elements
   - Proper heading hierarchy (h1 → h2 → h3)
   - `<section>` and `<article>` for content

**Expected Results:**

- ✅ All pages use semantic HTML5 elements
- ✅ Heading hierarchy is logical and sequential
- ✅ Landmark regions are properly defined

**Pages to Test:**

- Homepage (/)
- Vehicle listing (/vehicles)
- Vehicle details (/vehicles/[id])
- Dashboard (/dashboard)
- Admin panel (/admin)

---

### 2. Keyboard Navigation Testing

**Objective:** Verify all functionality is accessible via keyboard

**Steps:**

1. Close or disconnect mouse
2. Use Tab key to navigate forward
3. Use Shift+Tab to navigate backward
4. Use Enter/Space to activate buttons and links
5. Use Arrow keys for custom controls
6. Test skip-to-content link (Tab on page load)

**Expected Results:**

- ✅ Skip-to-content link appears on first Tab press
- ✅ All interactive elements are reachable via Tab
- ✅ Focus indicators are clearly visible (gold outline)
- ✅ Tab order is logical and intuitive
- ✅ No keyboard traps (can always Tab away)
- ✅ Mobile menu opens/closes with keyboard
- ✅ Modals trap focus appropriately

**Test Scenarios:**

- [ ] Navigate homepage hero section
- [ ] Use navigation menu (desktop and mobile)
- [ ] Complete booking form
- [ ] Filter vehicles
- [ ] Submit login form
- [ ] Navigate admin sidebar
- [ ] Interact with data tables

---

### 3. Screen Reader Testing

**Objective:** Verify content is properly announced to screen readers

**Steps:**

1. Enable screen reader (NVDA/JAWS/VoiceOver)
2. Navigate page using screen reader commands
3. Listen for proper announcements
4. Verify ARIA labels and descriptions

**Expected Results:**

- ✅ Page title is announced
- ✅ Landmark regions are identified
- ✅ Headings are announced with level
- ✅ Links have descriptive text
- ✅ Buttons have clear labels
- ✅ Form labels are associated with inputs
- ✅ Error messages are announced
- ✅ Images have appropriate alt text
- ✅ Icon-only buttons have aria-labels
- ✅ Current page is indicated in navigation

**Test with Screen Readers:**

- **NVDA (Windows):** Free, open-source
- **JAWS (Windows):** Commercial, widely used
- **VoiceOver (macOS/iOS):** Built-in

**Key Commands:**

- NVDA: Insert+Down Arrow (read next)
- JAWS: Down Arrow (read next)
- VoiceOver: VO+Right Arrow (read next)

---

### 4. ARIA Labels and Attributes Testing

**Objective:** Verify proper use of ARIA attributes

**Steps:**

1. Inspect elements with DevTools
2. Check for appropriate ARIA attributes
3. Verify aria-label, aria-describedby, aria-current

**Expected Results:**

- ✅ Icon buttons have aria-label
- ✅ Decorative icons have aria-hidden="true"
- ✅ Form errors use aria-describedby
- ✅ Invalid inputs have aria-invalid="true"
- ✅ Active nav items have aria-current="page"
- ✅ Expandable menus have aria-expanded
- ✅ Controlled regions have aria-controls

**Elements to Check:**

- [ ] Theme toggle button
- [ ] WhatsApp button
- [ ] Mobile menu button
- [ ] Social media links
- [ ] Form inputs with errors
- [ ] Navigation links
- [ ] Admin sidebar

---

### 5. Alt Text Testing

**Objective:** Verify all images have appropriate alt text

**Steps:**

1. Inspect all images on the page
2. Check alt attribute content
3. Verify decorative images use empty alt or aria-hidden

**Expected Results:**

- ✅ Content images have descriptive alt text
- ✅ Alt text describes image content and context
- ✅ Vehicle images include brand, model, type
- ✅ Decorative images use alt="" or aria-hidden="true"
- ✅ Alt text is concise but informative

**Images to Test:**

- [ ] Hero section background
- [ ] Vehicle card thumbnails
- [ ] Vehicle detail gallery
- [ ] Testimonial images
- [ ] Logo images
- [ ] Icon images

---

### 6. Color Contrast Testing

**Objective:** Verify text meets WCAG AA contrast ratios

**Steps:**

1. Use browser DevTools or WebAIM Contrast Checker
2. Test text against background colors
3. Test in both light and dark modes
4. Verify contrast ratios:
   - Normal text: 4.5:1 minimum
   - Large text (18pt+): 3:1 minimum

**Expected Results:**

- ✅ All text meets minimum contrast ratios
- ✅ Gold (#D4AF37) on black passes AA
- ✅ Cream (#F5F0E1) on black passes AAA
- ✅ Black on cream passes AAA
- ✅ Focus indicators are high contrast
- ✅ Error messages are readable

**Test Combinations:**

- [ ] Gold text on black background
- [ ] Cream text on black background
- [ ] Black text on cream background
- [ ] Gold text on cream background (large text only)
- [ ] Button text on gold background
- [ ] Link text in various contexts

**Tools:**

- Chrome DevTools: Inspect > Accessibility > Contrast
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [Colour Contrast Analyser](https://www.tpgi.com/color-contrast-checker/)

---

### 7. Form Label Testing

**Objective:** Verify all form inputs have associated labels

**Steps:**

1. Inspect form elements
2. Verify label elements with htmlFor attribute
3. Check aria-describedby for error messages
4. Test with screen reader

**Expected Results:**

- ✅ All inputs have associated <label> elements
- ✅ Labels use htmlFor matching input id
- ✅ Error messages linked via aria-describedby
- ✅ Required fields are indicated
- ✅ Screen reader announces labels correctly

**Forms to Test:**

- [ ] Login form
- [ ] Registration form
- [ ] Booking wizard (all steps)
- [ ] Contact form
- [ ] Admin vehicle form
- [ ] Admin booking form
- [ ] Search/filter forms

---

### 8. Focus Indicator Testing

**Objective:** Verify visible focus indicators on all interactive elements

**Steps:**

1. Use keyboard to navigate
2. Observe focus indicators
3. Verify visibility and contrast
4. Test in both light and dark modes

**Expected Results:**

- ✅ Focus indicators are clearly visible
- ✅ Gold outline (3px) with 2px offset
- ✅ Focus indicators work in both themes
- ✅ Custom components maintain focus styles
- ✅ Focus is never completely hidden

**Elements to Test:**

- [ ] Links
- [ ] Buttons
- [ ] Form inputs
- [ ] Navigation items
- [ ] Cards and interactive components
- [ ] Modal close buttons
- [ ] Dropdown triggers

---

### 9. Skip-to-Content Link Testing

**Objective:** Verify skip link functionality

**Steps:**

1. Load any page
2. Press Tab key once
3. Verify skip link appears
4. Press Enter to activate
5. Verify focus moves to main content

**Expected Results:**

- ✅ Skip link appears on first Tab press
- ✅ Link is visually prominent (gold background)
- ✅ Activating link moves focus to #main-content
- ✅ Skip link works on all pages

---

### 10. Responsive and Touch Target Testing

**Objective:** Verify touch targets meet minimum size requirements

**Steps:**

1. Open DevTools responsive mode
2. Test on mobile viewport (375px width)
3. Measure interactive element sizes
4. Verify minimum 44x44px touch targets

**Expected Results:**

- ✅ All buttons are at least 44x44px
- ✅ Links have adequate padding
- ✅ Mobile menu items are touch-friendly
- ✅ Form inputs are appropriately sized
- ✅ Icon buttons meet minimum size

**Elements to Test:**

- [ ] Mobile navigation buttons
- [ ] WhatsApp floating button
- [ ] Form submit buttons
- [ ] Card action buttons
- [ ] Admin sidebar links
- [ ] Social media icons

---

## Automated Testing

### Using axe DevTools

1. Install axe DevTools browser extension
2. Open DevTools and navigate to axe tab
3. Click "Scan ALL of my page"
4. Review and fix reported issues
5. Re-scan to verify fixes

### Using Lighthouse

1. Open Chrome DevTools
2. Navigate to Lighthouse tab
3. Select "Accessibility" category
4. Click "Generate report"
5. Review score and recommendations
6. Aim for 90+ score

### Using WAVE

1. Install WAVE browser extension
2. Click WAVE icon on any page
3. Review errors, alerts, and features
4. Fix critical errors first
5. Address warnings and alerts

---

## Test Results Template

### Test Session Information

- **Date:** [Date]
- **Tester:** [Name]
- **Browser:** [Browser + Version]
- **Screen Reader:** [If applicable]
- **Page Tested:** [URL]

### Results Summary

- **Semantic HTML:** ✅ Pass / ❌ Fail
- **Keyboard Navigation:** ✅ Pass / ❌ Fail
- **Screen Reader:** ✅ Pass / ❌ Fail
- **ARIA Attributes:** ✅ Pass / ❌ Fail
- **Alt Text:** ✅ Pass / ❌ Fail
- **Color Contrast:** ✅ Pass / ❌ Fail
- **Form Labels:** ✅ Pass / ❌ Fail
- **Focus Indicators:** ✅ Pass / ❌ Fail

### Issues Found

1. [Description of issue]
   - **Severity:** Critical / High / Medium / Low
   - **Location:** [Page/Component]
   - **Recommendation:** [How to fix]

### Notes

[Additional observations or comments]

---

## Continuous Testing

### During Development

- Run axe DevTools on new components
- Test keyboard navigation for new features
- Verify color contrast for new designs
- Check ARIA labels on interactive elements

### Before Release

- Complete full manual test suite
- Run automated tools (axe, Lighthouse, WAVE)
- Test with at least one screen reader
- Verify on mobile devices

### After Release

- Monitor user feedback
- Conduct periodic accessibility audits
- Update tests for new features
- Stay current with WCAG guidelines

---

## Resources

- [WCAG 2.1 Quick Reference](https://www.w3.org/WAI/WCAG21/quickref/)
- [WebAIM Screen Reader Testing](https://webaim.org/articles/screenreader_testing/)
- [Keyboard Accessibility](https://webaim.org/techniques/keyboard/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)

---

## Contact

For accessibility questions or to report issues:

- Email: accessibility@hilton-rides.com
- Internal: Contact development team
