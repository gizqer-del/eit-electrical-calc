import { ProjectProvider, useProject } from './state/ProjectContext';
import { AppShell } from './components/layout/AppShell';
import { OverviewView } from './components/project/OverviewView';
import { McpPumpsView } from './components/project/McpPumpsView';
import { MdbBusbarView } from './components/project/MdbBusbarView';
import { TransformerCapIscView } from './components/project/TransformerCapIscView';
import { LightingView } from './components/project/LightingView';
import { MasterCableScheduleView } from './components/project/MasterCableScheduleView';
import { QuickCalculatorsView } from './components/quick/QuickCalculatorsView';
import { ReportExportView } from './components/report/ReportExportView';

function ActiveView() {
  const { activeTab } = useProject();
  switch (activeTab) {
    case 'mcp':
      return <McpPumpsView />;
    case 'mdb':
      return <MdbBusbarView />;
    case 'transformer':
      return <TransformerCapIscView />;
    case 'lighting':
      return <LightingView />;
    case 'cables':
      return <MasterCableScheduleView />;
    case 'report':
      return <ReportExportView />;
    case 'quick_cable':
    case 'quick_conduit':
    case 'quick_pump':
    case 'quick_tx':
    case 'quick_lighting':
      return <QuickCalculatorsView mode={activeTab} />;
    case 'overview':
    default:
      return <OverviewView />;
  }
}

export default function App() {
  return (
    <ProjectProvider>
      <AppShell>
        <ActiveView />
      </AppShell>
    </ProjectProvider>
  );
}
