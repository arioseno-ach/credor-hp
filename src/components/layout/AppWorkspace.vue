<script setup lang="ts">
import { computed } from 'vue'
import { SidebarInset, useSidebar } from '@/components/ui/sidebar'
import Sidebar from '@/components/layout/Sidebar.vue'
import LenderSidebar from '@/components/lender/LenderSidebar.vue'
import TopBar from '@/components/layout/TopBar.vue'
import CredorOverviewHeader from '@/components/credor/CredorOverviewHeader.vue'
import CredorFinancingBanner from '@/components/credor/CredorFinancingBanner.vue'
import CredorCompactBanner from '@/components/credor/CredorCompactBanner.vue'
import CredorFinancingOptions from '@/components/credor/CredorFinancingOptions.vue'
import CredorPartnersSection from '@/components/credor/CredorPartnersSection.vue'
import CredorTransactionsSection from '@/components/credor/CredorTransactionsSection.vue'
import CredorPersonalisationAlert from '@/components/credor/CredorPersonalisationAlert.vue'
import LoanSimulationCard from '@/components/financing/LoanSimulationCard.vue'
import LoanCalculatorDialog from '@/components/financing/LoanCalculatorDialog.vue'
import CompanyHealthDialog from '@/components/financing/CompanyHealthDialog.vue'
import PersonalisationDrawer from '@/components/personalisation/PersonalisationDrawer.vue'
import DjpConnectDrawer from '@/components/credor/djp/DjpConnectDrawer.vue'
import CredorFinancingApply from '@/components/credor/CredorFinancingApply.vue'
import CredorApplicationDetail from '@/components/credor/CredorApplicationDetail.vue'
import CredorTransactionsPage from '@/components/credor/CredorTransactionsPage.vue'
import CredorRiskPulsePage from '@/components/credor/risk-pulse/CredorRiskPulsePage.vue'
import RiskPartnersPage from '@/components/credor/risk-pulse/RiskPartnersPage.vue'
import SalesTransactionsPage from '@/components/sales/SalesTransactionsPage.vue'
import SalesCreatePage from '@/components/sales/SalesCreatePage.vue'
import LenderLeadsPage from '@/components/lender/LenderLeadsPage.vue'
import LenderLeadDetailPage from '@/components/lender/LenderLeadDetailPage.vue'
import LenderContractPage from '@/components/lender/LenderContractPage.vue'
import LenderLoansPage from '@/components/lender/LenderLoansPage.vue'
import LenderSettingsPage from '@/components/lender/LenderSettingsPage.vue'
import { useAppView } from '@/composables/useAppView'
import ScenarioSwitcher from '@/components/prototype/ScenarioSwitcher.vue'
import CredorFinancingSidebar from '@/components/credor/CredorFinancingSidebar.vue'
import { usePrototypeState } from '@/lib/prototype/usePrototypeState'

const { isMobile, openMobile, setOpenMobile, toggleSidebar } = useSidebar()
const { view, activePortal, openSales, goHome } = useAppView()
const mobileNavOpen = computed(() => isMobile.value && openMobile.value)

const { state, bannerVariant, showAlert, showPartners, showTransactions, showLoanSimulationInMain } =
  usePrototypeState()

function closeMobileNav(label?: string) {
  if (isMobile.value) setOpenMobile(false)
  if (activePortal.value !== 'achilles') return
  // Prototype: only these sidebar items have pages.
  if (label === 'Sales Transaction') openSales()
  else if (label === 'Home' || label === 'Cash & Financing') goHome()
}
</script>

<template>
  <div class="app-shell">
    <LenderSidebar v-if="activePortal === 'lender'" @select="closeMobileNav" />
    <Sidebar v-else @select="closeMobileNav" />
    <SidebarInset class="app-workspace">
      <ScenarioSwitcher v-if="activePortal === 'achilles'" />
      <TopBar :menu-expanded="mobileNavOpen" @menu-click="toggleSidebar" />
      <main v-if="view.name === 'lender-leads'" class="app-content">
        <LenderLeadsPage />
      </main>
      <main v-else-if="view.name === 'lender-lead-detail'" class="app-content">
        <LenderLeadDetailPage
          :key="`lead-${view.id}`"
          :id="view.id"
          source="leads"
          :initial-tab="view.tab"
        />
      </main>
      <main v-else-if="view.name === 'lender-loan-detail'" class="app-content">
        <LenderLeadDetailPage
          :key="`loan-${view.id}`"
          :id="view.id"
          source="loans"
          :initial-tab="view.tab"
        />
      </main>
      <main v-else-if="view.name === 'lender-contract'" class="app-content">
        <LenderContractPage
          :key="`contract-${view.id}-${view.contractId}`"
          :id="view.id"
          :contract-id="view.contractId"
          :from="view.from"
        />
      </main>
      <main v-else-if="view.name === 'lender-loans'" class="app-content">
        <LenderLoansPage />
      </main>
      <main v-else-if="view.name === 'lender-settings'" class="app-content">
        <LenderSettingsPage :section="view.section" />
      </main>
      <main v-else-if="view.name === 'application'" class="app-content">
        <CredorApplicationDetail
          :key="view.id"
          :application-id="view.id"
          :just-submitted="view.justSubmitted"
        />
      </main>
      <main v-else-if="view.name === 'transactions'" class="app-content">
        <CredorTransactionsPage :key="view.tabId" :tab-id="view.tabId" />
      </main>
      <main v-else-if="view.name === 'risk-pulse'" class="app-content">
        <CredorRiskPulsePage :key="state.modules.riskPulse ?? 'ready'" />
      </main>
      <main v-else-if="view.name === 'sales'" class="app-content">
        <SalesTransactionsPage />
      </main>
      <main v-else-if="view.name === 'sales-create'" class="app-content">
        <SalesCreatePage />
      </main>
      <main v-else-if="view.name === 'partners'" class="app-content">
        <RiskPartnersPage />
      </main>
      <main v-else-if="view.name === 'partner-report'" class="app-content">
        <CredorRiskPulsePage :key="view.partnerId" :partner-id="view.partnerId" />
      </main>
      <main v-else class="app-content">
        <CredorOverviewHeader />
        <CredorPersonalisationAlert v-if="showAlert" />
        <div class="credor-body">
          <section class="credor-body__main" aria-label="Financing offers">
            <CredorFinancingBanner v-if="bannerVariant === 'carousel'" />
            <CredorCompactBanner v-else-if="bannerVariant === 'compact'" />
            <LoanSimulationCard v-if="showLoanSimulationInMain" />
            <CredorTransactionsSection v-if="showTransactions" />
            <CredorPartnersSection v-if="showPartners" />
            <CredorFinancingOptions />
          </section>
          <CredorFinancingSidebar />
        </div>
      </main>
    </SidebarInset>

    <template v-if="activePortal === 'achilles'">
      <Transition name="apply-modal">
        <div v-if="view.name === 'apply'" class="apply-modal-backdrop">
          <div class="apply-modal-sheet">
            <CredorFinancingApply :key="JSON.stringify(view.entry)" :entry="view.entry" />
          </div>
        </div>
      </Transition>
      <LoanCalculatorDialog />
      <CompanyHealthDialog />
      <PersonalisationDrawer />
      <DjpConnectDrawer />
    </template>
  </div>
</template>

<style scoped>
.apply-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  background: var(--semantic-bg-ach-color-bg-surface);
}

.apply-modal-sheet {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  background: var(--semantic-bg-ach-color-bg-surface);
}

.apply-modal-enter-active,
.apply-modal-leave-active {
  transition: opacity 200ms ease;
}

.apply-modal-enter-active .apply-modal-sheet,
.apply-modal-leave-active .apply-modal-sheet {
  transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease;
}

.apply-modal-enter-from,
.apply-modal-leave-to {
  opacity: 0;
}

.apply-modal-enter-from .apply-modal-sheet,
.apply-modal-leave-to .apply-modal-sheet {
  opacity: 0;
  transform: translateY(10px);
}

@media (prefers-reduced-motion: reduce) {
  .apply-modal-enter-active,
  .apply-modal-leave-active,
  .apply-modal-enter-active .apply-modal-sheet,
  .apply-modal-leave-active .apply-modal-sheet {
    transition: none;
  }
}

.app-shell {
  display: flex;
  width: 100%;
  min-height: 100vh;
}

.app-workspace {
  min-width: 0;
  min-height: 100vh;
  flex: 1;
  flex-direction: column;
  background: var(--semantic-bg-ach-color-bg-surface);
}

.app-content {
  box-sizing: border-box;
  display: flex;
  width: 100%;
  max-width: 1280px;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  margin-inline: auto;
  gap: var(--primitives-padding-6);
  padding: var(--primitives-padding-4) var(--primitives-padding-6) var(--primitives-padding-6);
  container-name: app-workspace;
  container-type: inline-size;
}

.credor-body {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: start;
  row-gap: var(--primitives-padding-5);
  column-gap: var(--primitives-padding-6);
}

.credor-body__main {
  display: grid;
  min-width: 0;
  gap: var(--primitives-padding-6);
  container-name: credor-main;
  container-type: inline-size;
}

@container app-workspace (max-width: 880px) {
  .credor-body {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .app-content {
    padding: var(--primitives-padding-4);
  }
}
</style>
