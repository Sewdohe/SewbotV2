import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create welcome plugin entry with UI metadata
  await prisma.plugin.upsert({
    where: { id: 'welcome-message' },
    update: {
      name: 'Welcome Message',
      description: 'Sends a customizable welcome message when users join',
      version: '1.0.0',
      author: 'System',
      configSchema: JSON.stringify({
        fields: [
          {
            key: 'enabled',
            type: 'boolean',
            description: 'Enable welcome messages',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: { uiType: 'checkbox', label: 'Enable Welcome Messages' },
          },
          {
            key: 'channelId',
            type: 'string',
            description: 'Channel to send welcome messages',
            defaultValue: '',
            required: true,
            validation: {},
            metadata: {
              uiType: 'channel-select',
              label: 'Welcome Channel',
              helpText: 'Select the channel where welcome messages will be sent',
            },
          },
          {
            key: 'message',
            type: 'string',
            description: 'Welcome message text',
            defaultValue: 'Welcome {user} to {server}!',
            required: false,
            validation: { min: 1, max: 2000 },
            metadata: {
              uiType: 'textarea',
              label: 'Welcome Message',
              placeholder: 'Welcome {user} to {server}!',
              helpText: 'Use {user} for mention, {server} for server name, {username} for username',
              rows: 4,
            },
          },
          {
            key: 'useEmbed',
            type: 'boolean',
            description: 'Send as embed instead of plain text',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: { uiType: 'checkbox', label: 'Use Embed' },
          },
          {
            key: 'embedColor',
            type: 'string',
            description: 'Embed color in hex format',
            defaultValue: '#5865F2',
            required: false,
            validation: { pattern: '^#[0-9A-F]{6}$' },
            metadata: {
              uiType: 'color-picker',
              label: 'Embed Color',
              showIf: { field: 'useEmbed', equals: true },
            },
          },
          {
            key: 'includeAvatar',
            type: 'boolean',
            description: 'Show user avatar in embed',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: {
              uiType: 'checkbox',
              label: 'Include Avatar',
              showIf: { field: 'useEmbed', equals: true },
            },
          },
          {
            key: 'pingRole',
            type: 'string',
            description: 'Role ID to ping when someone joins',
            defaultValue: '',
            required: false,
            validation: {},
            metadata: {
              uiType: 'role-select',
              label: 'Role to Ping',
              nullable: true,
              helpText: 'Leave empty to not ping any role',
            },
          },
        ],
      }),
    },
    create: {
      id: 'welcome-message',
      name: 'Welcome Message',
      description: 'Sends a customizable welcome message when users join',
      version: '1.0.0',
      author: 'System',
      configSchema: JSON.stringify({
        fields: [
          {
            key: 'enabled',
            type: 'boolean',
            description: 'Enable welcome messages',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: { uiType: 'checkbox', label: 'Enable Welcome Messages' },
          },
          {
            key: 'channelId',
            type: 'string',
            description: 'Channel to send welcome messages',
            defaultValue: '',
            required: true,
            validation: {},
            metadata: {
              uiType: 'channel-select',
              label: 'Welcome Channel',
              helpText: 'Select the channel where welcome messages will be sent',
            },
          },
          {
            key: 'message',
            type: 'string',
            description: 'Welcome message text',
            defaultValue: 'Welcome {user} to {server}!',
            required: false,
            validation: { min: 1, max: 2000 },
            metadata: {
              uiType: 'textarea',
              label: 'Welcome Message',
              placeholder: 'Welcome {user} to {server}!',
              helpText: 'Use {user} for mention, {server} for server name, {username} for username',
              rows: 4,
            },
          },
          {
            key: 'useEmbed',
            type: 'boolean',
            description: 'Send as embed instead of plain text',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: { uiType: 'checkbox', label: 'Use Embed' },
          },
          {
            key: 'embedColor',
            type: 'string',
            description: 'Embed color in hex format',
            defaultValue: '#5865F2',
            required: false,
            validation: { pattern: '^#[0-9A-F]{6}$' },
            metadata: {
              uiType: 'color-picker',
              label: 'Embed Color',
              showIf: { field: 'useEmbed', equals: true },
            },
          },
          {
            key: 'includeAvatar',
            type: 'boolean',
            description: 'Show user avatar in embed',
            defaultValue: true,
            required: false,
            validation: {},
            metadata: {
              uiType: 'checkbox',
              label: 'Include Avatar',
              showIf: { field: 'useEmbed', equals: true },
            },
          },
          {
            key: 'pingRole',
            type: 'string',
            description: 'Role ID to ping when someone joins',
            defaultValue: '',
            required: false,
            validation: {},
            metadata: {
              uiType: 'role-select',
              label: 'Role to Ping',
              nullable: true,
              helpText: 'Leave empty to not ping any role',
            },
          },
        ],
      }),
    },
  });

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
