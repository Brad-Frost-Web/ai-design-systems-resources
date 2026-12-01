// Eddie's supported sprite API, with the official Claude mark added at build time.
globalThis.DS_ICON_URL = "/icons/resources.svg";

import "@brad-frost-web/eddie-web-components/components/button/button.js";
import "@brad-frost-web/eddie-web-components/components/header/header.js";
import "@brad-frost-web/eddie-web-components/components/logo/logo.js";
import "@brad-frost-web/eddie-web-components/components/nav-container/nav-container.js";
import "@brad-frost-web/eddie-web-components/components/primary-nav/primary-nav.js";
import "@brad-frost-web/eddie-web-components/components/primary-nav-item/primary-nav-item.js";
import "@brad-frost-web/eddie-web-components/components/layout-container/layout-container.js";
import "@brad-frost-web/eddie-web-components/components/card/card.js";
import "@brad-frost-web/eddie-web-components/components/image/image.js";
import "@brad-frost-web/eddie-web-components/components/icon/icon.js";
import "@brad-frost-web/eddie-web-components/components/heading/heading.js";
import "@brad-frost-web/eddie-web-components/components/text-passage/text-passage.js";
import "@brad-frost-web/eddie-web-components/components/main/main.js";
import "@brad-frost-web/eddie-web-components/components/grid/grid.js";
import "@brad-frost-web/eddie-web-components/components/grid-item/grid-item.js";
import "@brad-frost-web/eddie-web-components/components/tag/tag.js";
import "@brad-frost-web/eddie-web-components/components/accordion/accordion.js";
import "@brad-frost-web/eddie-web-components/components/accordion-panel/accordion-panel.js";
import "@brad-frost-web/eddie-web-components/components/toolbar/toolbar.js";
import "@brad-frost-web/eddie-web-components/components/select-field/select-field.js";

// Adaptive layer — Eddie components composed by the resource surfaces
import "@brad-frost-web/eddie-web-components/components/section/section.js";
import "@brad-frost-web/eddie-web-components/components/band/band.js";
import "@brad-frost-web/eddie-web-components/components/single-field-form/single-field-form.js";
import "@brad-frost-web/eddie-recipes/recipes/common/search-form/search-form.js";
import "@brad-frost-web/eddie-web-components/components/radio-field/radio-field.js";
import "@brad-frost-web/eddie-web-components/components/radio-field-item/radio-field-item.js";
import "@brad-frost-web/eddie-web-components/components/timeline/timeline.js";
import "@brad-frost-web/eddie-web-components/components/timeline-node/timeline-node.js";
import "@brad-frost-web/eddie-web-components/components/key-value-table/key-value-table.js";
import "@brad-frost-web/eddie-web-components/components/key-value-table-row/key-value-table-row.js";
import "@brad-frost-web/eddie-web-components/components/code/code.js";
import "@brad-frost-web/eddie-web-components/components/alert/alert.js";
import "@brad-frost-web/eddie-web-components/components/skeleton/skeleton.js";
import "@brad-frost-web/eddie-web-components/components/table/table.js";
import "@brad-frost-web/eddie-web-components/components/table-header/table-header.js";
import "@brad-frost-web/eddie-web-components/components/table-header-cell/table-header-cell.js";
import "@brad-frost-web/eddie-web-components/components/table-body/table-body.js";
import "@brad-frost-web/eddie-web-components/components/table-row/table-row.js";
import "@brad-frost-web/eddie-web-components/components/table-cell/table-cell.js";
import "@brad-frost-web/eddie-web-components/components/tabs/tabs.js";
import "@brad-frost-web/eddie-web-components/components/tab/tab.js";
import "@brad-frost-web/eddie-web-components/components/toggle/toggle.js";
import "@brad-frost-web/eddie-web-components/components/show-hide/show-hide.js";
import "@brad-frost-web/eddie-web-components/components/tag-list/tag-list.js";
import "@brad-frost-web/eddie-web-components/components/link-list/link-list.js";
import "@brad-frost-web/eddie-web-components/components/link-list-item/link-list-item.js";
import "@brad-frost-web/eddie-web-components/components/text-link/text-link.js";
import "@brad-frost-web/eddie-web-components/components/loading-indicator/loading-indicator.js";

// Eddie recipes + charts the stage may compose (all from the catalog manifest)
import "@brad-frost-web/eddie-recipes/recipes/common/timeline-node-link/timeline-node-link.js";
import "@brad-frost-web/eddie-recipes/recipes/common/timeline-node-video/timeline-node-video.js";
import "@brad-frost-web/eddie-recipes/recipes/common/stat-card/stat-card.js";
import "@brad-frost-web/eddie-charts/charts/common/bar-chart/bar-chart.js";

// Eddie's theme switcher/customizer recipe (floating trigger in base.njk)
import "@brad-frost-web/eddie-recipes/recipes/tools/theme-customizer/theme-customizer.js";

// Project-local recipes (light-DOM Lit compositions of the above)
import "./course-hero.js";
import "./recipes/concierge.js";
import "./recipes/adaptive-stage.js";
import "./recipes/constellation.js";
