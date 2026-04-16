import { AlertTriangle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface FeatureNotAvailableProps {
  featureName: string;
  planName?: string;
  showUpgradeButton?: boolean;
  upgradeLink?: string;
}

export default function FeatureNotAvailable({
  featureName,
  planName = 'current plan',
  showUpgradeButton = true,
  upgradeLink = '/settings/billing'
}: FeatureNotAvailableProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
      <div className="mb-6">
        <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Feature Not Available</h1>
        <p className="text-lg text-gray-600 max-w-md mx-auto">
          The <span className="font-semibold">{featureName}</span> feature is not included in your {planName}.
        </p>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6 max-w-md">
        <div className="flex items-start">
          <CheckCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 mr-3 flex-shrink-0" />
          <div className="text-left">
            <h3 className="font-medium text-blue-800 dark:text-blue-300 mb-1">Upgrade Your Plan</h3>
            <p className="text-sm text-blue-700 dark:text-blue-400">
              Upgrade to a higher plan to access this feature and unlock more powerful tools for your business.
            </p>
          </div>
        </div>
      </div>

      {showUpgradeButton && (
        <div className="flex flex-col sm:flex-row gap-3">
          <Link href={upgradeLink} passHref legacyBehavior>
            <Button className="px-6 py-2.5">
              Upgrade Plan
            </Button>
          </Link>
          <Link href="/" passHref legacyBehavior>
            <Button variant="outline" className="px-6 py-2.5">
              Back to Dashboard
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}