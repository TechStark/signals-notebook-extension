import { useEffect, useState } from 'react';
import { Button, ConfigProvider, Flex, Space, Tag, Typography } from 'antd';
import {
  chromePermissionChecker,
  getHostPermissionStatus,
  type ExtensionConfig
} from '@shared/config';

function PopupContent() {
  const [config, setConfig] = useState<ExtensionConfig | null>(null);
  const [granted, setGranted] = useState<Record<string, boolean>>({});
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [granting, setGranting] = useState<string | null>(null);
  const [denied, setDenied] = useState<Record<string, boolean>>({});

  const refreshGranted = async (hosts: string[]) => {
    setGranted(await getHostPermissionStatus(hosts, chromePermissionChecker));
    setStatusLoaded(true);
  };

  useEffect(() => {
    void chrome.runtime.sendMessage({ type: 'GET_CONFIG' }).then((cfg: ExtensionConfig) => {
      setConfig(cfg);
      void refreshGranted(cfg.snbHosts);
    });
  }, []);

  const handleGrant = async (host: string) => {
    setGranting(host);
    try {
      const ok = await chrome.runtime.sendMessage({ type: 'REQUEST_HOST_PERMISSION', host });
      setDenied((d) => ({ ...d, [host]: !ok }));
      if (config) await refreshGranted(config.snbHosts);
    } finally {
      setGranting(null);
    }
  };

  if (!config) return null;

  return (
    <Flex vertical gap="small" style={{ padding: 12, minWidth: 340, maxWidth: 420 }}>
      <Typography.Text strong>Signals Notebook Extension</Typography.Text>
      {config.snbHosts.length > 0 ? (
        <Flex vertical gap={6}>
          {config.snbHosts.map((host) => (
            <Flex key={host} align="center" justify="space-between" gap={8}>
              <Typography.Text code style={{ fontSize: 11, wordBreak: 'break-all' }}>
                {host}
              </Typography.Text>
              <Space size={4} style={{ flexShrink: 0 }}>
                {statusLoaded &&
                  (granted[host] ? (
                    <Tag color="success" style={{ marginInlineEnd: 0 }}>
                      Active
                    </Tag>
                  ) : (
                    <>
                      {denied[host] && (
                        <Typography.Text type="warning" style={{ fontSize: 11 }}>
                          Permission denied
                        </Typography.Text>
                      )}
                      <Button
                        size="small"
                        loading={granting === host}
                        onClick={() => void handleGrant(host)}
                      >
                        Grant
                      </Button>
                    </>
                  ))}
              </Space>
            </Flex>
          ))}
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            Host permissions are granted per browser and don't sync with the host list. Reload
            open SNB tabs after granting — pages opened earlier don't pick up the new script.
          </Typography.Text>
        </Flex>
      ) : (
        <Typography.Text type="secondary">No Signals Notebook host configured yet.</Typography.Text>
      )}
      <Button type="primary" block onClick={() => chrome.runtime.openOptionsPage()}>
        Open settings
      </Button>
    </Flex>
  );
}

export function PopupApp() {
  return (
    <ConfigProvider>
      <PopupContent />
    </ConfigProvider>
  );
}