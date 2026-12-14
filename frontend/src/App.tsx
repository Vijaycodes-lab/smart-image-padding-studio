import { useStudioSession } from "./hooks";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { AboutProjectPage } from "./pages/AboutProjectPage";
import { AlgorithmComparisonPage } from "./pages/AlgorithmComparisonPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ImageAnalyticsPage } from "./pages/ImageAnalyticsPage";
import { LearnPaddingPage } from "./pages/LearnPaddingPage";
import { PaddingStudioPage } from "./pages/PaddingStudioPage";
import { PixelExplorerPage } from "./pages/PixelExplorerPage";
import { ReportsDownloadsPage } from "./pages/ReportsDownloadsPage";
import { SmartPreprocessingPage } from "./pages/SmartPreprocessingPage";

function App() {
  const session = useStudioSession();

  const renderPage = () => {
    switch (session.activeNav) {
      case "dashboard":
        return (
          <DashboardPage
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            padMeta={session.padMeta}
            history={session.history}
            isInspecting={session.isInspecting}
            error={session.error}
            onUploadFile={session.uploadFile}
            onSelectSample={session.loadSample}
            onClearImage={session.clearImage}
            onNavigate={session.setActiveNav}
          />
        );

      case "studio":
        return (
          <PaddingStudioPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            paddedPreviewUrl={session.paddedPreviewUrl}
            paddedBlob={session.paddedBlob}
            padMeta={session.padMeta}
            isPadding={session.isPadding}
            error={session.error}
            onUpdateConfig={session.updateConfig}
            onUpdateSide={session.updateSide}
            onApplyRecommendation={session.applyRecommendation}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
            onRecordHistory={session.recordHistory}
          />
        );

      case "pixels":
        return (
          <PixelExplorerPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
          />
        );

      case "preprocess":
        return (
          <SmartPreprocessingPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
            onRecordHistory={session.recordHistory}
          />
        );

      case "compare":
        return (
          <AlgorithmComparisonPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
            onRecordHistory={session.recordHistory}
          />
        );

      case "analytics":
        return (
          <ImageAnalyticsPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
          />
        );

      case "learn":
        return <LearnPaddingPage />;

      case "reports":
        return (
          <ReportsDownloadsPage
            sourceFile={session.sourceFile}
            inspection={session.inspection}
            samples={session.samples}
            config={session.config}
            paddedBlob={session.paddedBlob}
            padMeta={session.padMeta}
            onSelectSample={session.loadSample}
            onNavigate={session.setActiveNav}
            onRecordHistory={session.recordHistory}
          />
        );

      case "about":
        return <AboutProjectPage />;
    }
  };

  return (
    <DashboardLayout
      activeNav={session.activeNav}
      onSelectNav={session.setActiveNav}
      backendOnline={session.backendOnline}
      inspection={session.inspection}
      onResetSettings={session.resetConfig}
      onClearImage={session.clearImage}
    >
      {renderPage()}
    </DashboardLayout>
  );
}

export default App;
