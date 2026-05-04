const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes, Collection } = require('discord.js');

const client = new Client({ 
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates
    ] 
});

// ボットが切断されたかどうかを管理
const botInVC = new Collection();

client.once('ready', async () => {
    console.log(`✅ 起動完了！ ${client.user.tag}`);
    
    // スラッシュコマンドを登録
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    
    const commands = [
        new SlashCommandBuilder()
            .setName('loopvc')
            .setDescription('ボットを自分のボイスチャンネルに呼びます（管理者限定）'),
        new SlashCommandBuilder()
            .setName('leavevc')
            .setDescription('ボットをボイスチャンネルから切断します（管理者限定）')
    ];
    
    try {
        await rest.put(Routes.applicationCommands(client.user.id), { body: commands.map(cmd => cmd.toJSON()) });
        console.log('✅ コマンド登録完了！');
    } catch (error) {
        console.error(error);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isCommand()) return;
    
    // 🟢 ボットを参加させるコマンド
    if (interaction.commandName === 'loopvc') {
        // 管理者チェック
        if (!interaction.member.permissions.has('Administrator')) {
            return interaction.reply({ 
                content: '❌ このコマンドはサーバー管理者だけが使えます', 
                ephemeral: true 
            });
        }
        
        // 自分がVCにいるかチェック
        const voiceChannel = interaction.member.voice.channel;
        if (!voiceChannel) {
            return interaction.reply({ 
                content: '❌ まずあなたがボイスチャンネルに入ってください', 
                ephemeral: true 
            });
        }
        
        // ボットがすでに同じVCにいる場合
        const botMember = interaction.guild.members.me;
        if (botMember.voice.channelId === voiceChannel.id) {
            return interaction.reply({ 
                content: '✅ ボットはもうそのVCにいます！', 
                ephemeral: true 
            });
        }
        
        try {
            await voiceChannel.join();
            botInVC.set(interaction.guild.id, true);
            await interaction.reply(`✅ ${voiceChannel.name} に参加しました！\n🔒 管理者が /leavevc を実行するまで切断されません`);
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ 参加に失敗しました', ephemeral: true });
        }
    }
    
    // 🔴 ボットを切断させるコマンド
    if (interaction.commandName === 'leavevc') {
        // 管理者チェック
        if (!interaction.member.permissions.has('Administrator')) {
            return interaction.reply({ 
                content: '❌ このコマンドはサーバー管理者だけが使えます', 
                ephemeral: true 
            });
        }
        
        const botMember = interaction.guild.members.me;
        if (!botMember.voice.channel) {
            return interaction.reply({ 
                content: '❌ ボットはどこにも参加していません', 
                ephemeral: true 
            });
        }
        
        try {
            await botMember.voice.disconnect();
            botInVC.delete(interaction.guild.id);
            await interaction.reply('🔇 ボットを切断しました');
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ 切断に失敗しました', ephemeral: true });
        }
    }
});

// エラーが起きても落ちないようにする
process.on('unhandledRejection', error => {
    console.error('エラーが発生しました:', error);
});

client.login(process.env.TOKEN);