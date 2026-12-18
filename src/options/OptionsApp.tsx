import { useEffect, useState } from 'react';
import { App as AntdApp, Button, ConfigProvider, Empty, Flex, Input, List, Space, Tag, Typography } from 'antd';
import {
  chromePermissionChecker,
  getConfig,
  getHostPermissionStatus,
  isValidSnbHost,
  setConfig
} from '@shared/config';

interface HostListProps {
  hosts: string[];
  granted: Record<string, boolean>;
  granting: string | null;
  onGrant: (host: string) => void;
  onRemove: (host: string) => void;
}

function HostList({ hosts, granted, granting, onGrant, onRemove }: HostListProps) {
  if (hosts.length === 0) return <Empty description="No hosts configured yet" />;

  return (
    <List
      bordered
      dataSource={hosts}
      renderItem={(host) => (
        <List.Item
          actions={[
            <Button key="remove" danger variant="link" onClick={() => onRemove(host)}>
              Remove
            </Button>
          ]}
        >
          <Flex
            align="center"
            justify="space-between"
            gap={12}
            style={{ width: '100%' }}
          >
            <Typography.Text style={{ wordBreak: 'break-all' }}>{host}</Typography.Text>
            <Space size={8} style={{ flexShrink: 0 }}>
              <Tag
                color={granted[host] ? 'success' : 'warning'}
                style={{ marginInlineEnd: 0 }}
              >
                {granted[host] ? 'Granted' : 'Permission missing'}
              </Tag>
              {!granted[host] && (
                <Button
                  size="small"
                  loading={granting === host}
                  onClick={() => onGrant(host)}
                >
                  Grant
                </Button>
              )}
            </Space>
          </Flex>
        </List.Item>
      )}
    />
  );
}

function AddHostForm({ existing, onAdded }: { existing: string[]; onAdded: (host: string) => void }) {
  const { message } = AntdApp.useApp();
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const host = value.trim().toLowerCase();

    if (!isValidSnbHost(host)) {
      message.error('Enter a valid host, e.g. my-instance.signalsresearch.revvitycloud.com or *.signalsresearch.revvitycloud.com');
      return;
    }
    if (existing.includes(host)) {
      message.error('That host is already added.');
      return;
    }

    setSubmitting(true);
    try {
      const granted = await chrome.runtime.sendMessage({ type: 'REQUEST_HOST_PERMISSION', host });
      if (!granted) {
        message.error('Permission denied — enhancements will not run on this domain.');
        return;
      }
      onAdded(host);
      setValue('');
      message.success('Saved.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Space.Compact style={{ width: '100%' }}>
      <Input
        placeholder="my-instance.signalsresearch.revvitycloud.com or *.signalsresearch.revvitycloud.com"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onPressEnter={handleSubmit}
      />
      <Button type="primary" loading={submitting} onClick={handleSubmit}>
        Add
      </Button>
    </Space.Compact>
  );
}

function OptionsPage() {
  const { message } = AntdApp.useApp();
  const [hosts, setHosts] = useState<string[] | null>(null);
  const [granted, setGranted] = useState<Record<string, boolean>>({});
  const [granting, setGranting] = useState<string | null>(null);

  const refreshGranted = async (list: string[]) => {
    setGranted(await getHostPermissionStatus(list, chromePermissionChecker));
  };

  useEffect(() => {
    void getConfig().then((config) => {
      setHosts(config.snbHosts);
      void refreshGranted(config.snbHosts);
    });
  }, []);

  if (hosts === null) return null;

  const persist = async (next: string[]) => {
    setHosts(next);
    await setConfig({ snbHosts: next });
    await refreshGranted(next);
  };

  const handleGrant = async (host: string) => {
    setGranting(host);
    try {
      const ok = await chrome.runtime.sendMessage({ type: 'REQUEST_HOST_PERMISSION', host });
      if (ok) {
        message.success(`Permission granted for ${host}. Reload open SNB tabs to apply.`);
      } else {
        message.error(`Permission denied for ${host} — enhancements will not run there.`);
      }
      await refreshGranted(hosts);
    } finally {
      setGranting(null);
    }
  };

  return (
    <Flex vertical gap="middle" style={{ maxWidth: 720, margin: '40px auto' }}>
      <Typography.Title level={3}>Signals Notebook Extension</Typography.Title>
      <Typography.Paragraph type="secondary">
        Add the Signals Notebook hosts where enhancements should run. Use a subdomain wildcard (e.g.{' '}
        <Typography.Text code>*.signalsresearch.revvitycloud.com</Typography.Text>) to cover every instance under one domain.
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        The host list syncs across browsers via your Google account, but host permissions are
        granted per browser and never sync — a host added on another browser still needs a
        one-time grant here.
      </Typography.Paragraph>
      <AddHostForm existing={hosts} onAdded={(host) => void persist([...hosts, host])} />
      <HostList
        hosts={hosts}
        granted={granted}
        granting={granting}
        onGrant={(host) => void handleGrant(host)}
        onRemove={(host) => void persist(hosts.filter((h) => h !== host))}
      />
    </Flex>
  );
}

export function OptionsApp() {
  return (
    <ConfigProvider>
      <AntdApp>
        <OptionsPage />
      </AntdApp>
    </ConfigProvider>
  );
}
