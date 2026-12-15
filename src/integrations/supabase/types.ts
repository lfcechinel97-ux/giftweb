export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string | null
          email: string
          id: string
          nome: string | null
          pausado: boolean
          vendedor_id: string | null
          vendedores_extras: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id: string
          nome?: string | null
          pausado?: boolean
          vendedor_id?: string | null
          vendedores_extras?: string[]
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          nome?: string | null
          pausado?: boolean
          vendedor_id?: string | null
          vendedores_extras?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "admin_users_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "sistema_vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      calc_config: {
        Row: {
          atualizado_em: string
          chave: string
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          valor: NonNullable<Json>
        }
        Update: {
          atualizado_em?: string
          chave?: string
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      catalogo_clientes: {
        Row: {
          ativo: boolean
          categoria: string
          categoria_rotulo: string | null
          codigo: string
          cores: NonNullable<Json>
          created_at: string
          destaque: boolean
          faixa1_preco: number | null
          faixa1_qtd: number | null
          faixa2_preco: number | null
          faixa2_qtd: number | null
          faixa3_preco: number | null
          faixa3_qtd: number | null
          grupo: string | null
          grupo_rotulo: string | null
          id: string
          imagem_secundaria_url: string | null
          imagem_url: string | null
          nome: string
          ordem: number
          preco: number | null
          subcategoria: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          categoria_rotulo?: string | null
          codigo: string
          cores?: NonNullable<Json>
          created_at?: string
          destaque?: boolean
          faixa1_preco?: number | null
          faixa1_qtd?: number | null
          faixa2_preco?: number | null
          faixa2_qtd?: number | null
          faixa3_preco?: number | null
          faixa3_qtd?: number | null
          grupo?: string | null
          grupo_rotulo?: string | null
          id?: string
          imagem_secundaria_url?: string | null
          imagem_url?: string | null
          nome: string
          ordem?: number
          preco?: number | null
          subcategoria?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          categoria_rotulo?: string | null
          codigo?: string
          cores?: NonNullable<Json>
          created_at?: string
          destaque?: boolean
          faixa1_preco?: number | null
          faixa1_qtd?: number | null
          faixa2_preco?: number | null
          faixa2_qtd?: number | null
          faixa3_preco?: number | null
          faixa3_qtd?: number | null
          grupo?: string | null
          grupo_rotulo?: string | null
          id?: string
          imagem_secundaria_url?: string | null
          imagem_url?: string | null
          nome?: string
          ordem?: number
          preco?: number | null
          subcategoria?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_whatsapp_historico: {
        Row: {
          codigos: string[]
          created_at: string
          id: string
          nao_encontrados: string[]
          paginas: number
          titulo: string
          user_id: string | null
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          codigos?: string[]
          created_at?: string
          id?: string
          nao_encontrados?: string[]
          paginas?: number
          titulo?: string
          user_id?: string | null
          usuario?: string | null
        }
        Update: {
          codigos?: string[]
          created_at?: string
          id?: string
          nao_encontrados?: string[]
          paginas?: number
          titulo?: string
          user_id?: string | null
          usuario?: string | null
        }
        Relationships: []
      }
      comercial_analises: {
        Row: {
          bruto: Json | null
          conversa_id: string
          criado_em: string
          etapa_funil: string | null
          id: string
          melhorias: NonNullable<Json>
          modelo: string
          nota: number | null
          nota_sdr: number | null
          objecoes: NonNullable<Json>
          oportunidades_perdidas: NonNullable<Json>
          pontos_fortes: NonNullable<Json>
          proximo_passo: string | null
          resultado: string | null
          resumo: string | null
          sdr: Json | null
          tokens_entrada: number | null
          tokens_saida: number | null
          transcricao_hash: string | null
        }
        ComputedFields: never
        Insert: {
          bruto?: Json | null
          conversa_id: string
          criado_em?: string
          etapa_funil?: string | null
          id?: string
          melhorias?: NonNullable<Json>
          modelo: string
          nota?: number | null
          nota_sdr?: number | null
          objecoes?: NonNullable<Json>
          oportunidades_perdidas?: NonNullable<Json>
          pontos_fortes?: NonNullable<Json>
          proximo_passo?: string | null
          resultado?: string | null
          resumo?: string | null
          sdr?: Json | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          transcricao_hash?: string | null
        }
        Update: {
          bruto?: Json | null
          conversa_id?: string
          criado_em?: string
          etapa_funil?: string | null
          id?: string
          melhorias?: NonNullable<Json>
          modelo?: string
          nota?: number | null
          nota_sdr?: number | null
          objecoes?: NonNullable<Json>
          oportunidades_perdidas?: NonNullable<Json>
          pontos_fortes?: NonNullable<Json>
          proximo_passo?: string | null
          resultado?: string | null
          resumo?: string | null
          sdr?: Json | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          transcricao_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comercial_analises_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "comercial_conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      comercial_configuracoes: {
        Row: {
          atualizado_em: string
          chave: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          valor?: string
        }
        Update: {
          atualizado_em?: string
          chave?: string
          valor?: string
        }
        Relationships: []
      }
      comercial_conversas: {
        Row: {
          atendente: string | null
          atualizado_em: string
          bruto: Json | null
          canal: string | null
          cliente_sem_resposta: boolean | null
          consultor_entrou_em: string | null
          contato_nome: string | null
          contato_telefone: string | null
          criado_em: string
          emails: string[] | null
          handoff_em: string | null
          id: string
          iniciada_em: string | null
          mensagens: Json | null
          mensagens_consultor: number | null
          mensagens_sdr: number | null
          origem_detectada: string | null
          primeira_mensagem_bruto: Json | null
          primeira_mensagem_cliente: string | null
          primeira_mensagem_em: string | null
          status: string | null
          tempo_mediano_resposta_seg: number | null
          tempo_primeira_resposta_seg: number | null
          total_mensagens: number
          transcricao: string | null
          transcricao_caracteres: number | null
          transcricao_hash: string | null
          ultima_mensagem_em: string | null
        }
        ComputedFields: never
        Insert: {
          atendente?: string | null
          atualizado_em?: string
          bruto?: Json | null
          canal?: string | null
          cliente_sem_resposta?: boolean | null
          consultor_entrou_em?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          criado_em?: string
          emails?: string[] | null
          handoff_em?: string | null
          id: string
          iniciada_em?: string | null
          mensagens?: Json | null
          mensagens_consultor?: number | null
          mensagens_sdr?: number | null
          origem_detectada?: string | null
          primeira_mensagem_bruto?: Json | null
          primeira_mensagem_cliente?: string | null
          primeira_mensagem_em?: string | null
          status?: string | null
          tempo_mediano_resposta_seg?: number | null
          tempo_primeira_resposta_seg?: number | null
          total_mensagens?: number
          transcricao?: string | null
          transcricao_caracteres?: never
          transcricao_hash?: string | null
          ultima_mensagem_em?: string | null
        }
        Update: {
          atendente?: string | null
          atualizado_em?: string
          bruto?: Json | null
          canal?: string | null
          cliente_sem_resposta?: boolean | null
          consultor_entrou_em?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          criado_em?: string
          emails?: string[] | null
          handoff_em?: string | null
          id?: string
          iniciada_em?: string | null
          mensagens?: Json | null
          mensagens_consultor?: number | null
          mensagens_sdr?: number | null
          origem_detectada?: string | null
          primeira_mensagem_bruto?: Json | null
          primeira_mensagem_cliente?: string | null
          primeira_mensagem_em?: string | null
          status?: string | null
          tempo_mediano_resposta_seg?: number | null
          tempo_primeira_resposta_seg?: number | null
          total_mensagens?: number
          transcricao?: string | null
          transcricao_caracteres?: never
          transcricao_hash?: string | null
          ultima_mensagem_em?: string | null
        }
        Relationships: []
      }
      comercial_diagnosticos: {
        Row: {
          conteudo: NonNullable<Json>
          criado_em: string
          escopo: Json | null
          id: string
          instrucoes: string | null
          modelo: string | null
          modo: string | null
          periodo_fim: string | null
          periodo_inicio: string | null
          titulo: string | null
          tokens_entrada: number | null
          tokens_saida: number | null
          total_conversas: number | null
        }
        ComputedFields: never
        Insert: {
          conteudo: NonNullable<Json>
          criado_em?: string
          escopo?: Json | null
          id?: string
          instrucoes?: string | null
          modelo?: string | null
          modo?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          titulo?: string | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          total_conversas?: number | null
        }
        Update: {
          conteudo?: NonNullable<Json>
          criado_em?: string
          escopo?: Json | null
          id?: string
          instrucoes?: string | null
          modelo?: string | null
          modo?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          titulo?: string | null
          tokens_entrada?: number | null
          tokens_saida?: number | null
          total_conversas?: number | null
        }
        Relationships: []
      }
      comercial_leads_meta: {
        Row: {
          anuncio: string | null
          campanha: string | null
          chave: string
          conjunto: string | null
          conversa_id: string | null
          dados: Json | null
          email: string | null
          formulario: string | null
          id: string
          importado_em: string
          lead_criado_em: string | null
          nome: string | null
          plataforma: string | null
          telefone: string | null
          vinculado_em: string | null
          vinculo_metodo: string | null
          vinculo_score: number | null
        }
        ComputedFields: never
        Insert: {
          anuncio?: string | null
          campanha?: string | null
          chave: string
          conjunto?: string | null
          conversa_id?: string | null
          dados?: Json | null
          email?: string | null
          formulario?: string | null
          id?: string
          importado_em?: string
          lead_criado_em?: string | null
          nome?: string | null
          plataforma?: string | null
          telefone?: string | null
          vinculado_em?: string | null
          vinculo_metodo?: string | null
          vinculo_score?: number | null
        }
        Update: {
          anuncio?: string | null
          campanha?: string | null
          chave?: string
          conjunto?: string | null
          conversa_id?: string | null
          dados?: Json | null
          email?: string | null
          formulario?: string | null
          id?: string
          importado_em?: string
          lead_criado_em?: string | null
          nome?: string | null
          plataforma?: string | null
          telefone?: string | null
          vinculado_em?: string | null
          vinculo_metodo?: string | null
          vinculo_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "comercial_leads_meta_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "comercial_conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      comercial_origens_regras: {
        Row: {
          campanha: string | null
          criado_em: string
          id: string
          origem: string
          padrao: string
        }
        ComputedFields: never
        Insert: {
          campanha?: string | null
          criado_em?: string
          id?: string
          origem: string
          padrao: string
        }
        Update: {
          campanha?: string | null
          criado_em?: string
          id?: string
          origem?: string
          padrao?: string
        }
        Relationships: []
      }
      despachos_historico: {
        Row: {
          caixa_alt_cm: number
          caixa_comp_cm: number
          caixa_larg_cm: number
          criado_em: string
          criado_por: string | null
          criado_por_nome: string | null
          data: string
          estimativa: Json | null
          id: number
          observacao: string | null
          ocupacao_pct: number
          peso_real_kg: number
          referencia_pedido: string | null
          status: string
          validado_em: string | null
          validado_por: string | null
          validado_por_nome: string | null
        }
        ComputedFields: never
        Insert: {
          caixa_alt_cm: number
          caixa_comp_cm: number
          caixa_larg_cm: number
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data?: string
          estimativa?: Json | null
          id?: number
          observacao?: string | null
          ocupacao_pct?: number
          peso_real_kg: number
          referencia_pedido?: string | null
          status?: string
          validado_em?: string | null
          validado_por?: string | null
          validado_por_nome?: string | null
        }
        Update: {
          caixa_alt_cm?: number
          caixa_comp_cm?: number
          caixa_larg_cm?: number
          criado_em?: string
          criado_por?: string | null
          criado_por_nome?: string | null
          data?: string
          estimativa?: Json | null
          id?: number
          observacao?: string | null
          ocupacao_pct?: number
          peso_real_kg?: number
          referencia_pedido?: string | null
          status?: string
          validado_em?: string | null
          validado_por?: string | null
          validado_por_nome?: string | null
        }
        Relationships: []
      }
      despachos_historico_itens: {
        Row: {
          codigo_amigavel: string
          codigo_composto: string | null
          despacho_id: number
          id: number
          qtd: number
        }
        ComputedFields: never
        Insert: {
          codigo_amigavel: string
          codigo_composto?: string | null
          despacho_id: number
          id?: number
          qtd: number
        }
        Update: {
          codigo_amigavel?: string
          codigo_composto?: string | null
          despacho_id?: number
          id?: number
          qtd?: number
        }
        Relationships: [
          {
            foreignKeyName: "despachos_historico_itens_despacho_id_fkey"
            columns: ["despacho_id"]
            isOneToOne: false
            referencedRelation: "despachos_historico"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_featured_showcase: {
        Row: {
          badge_text: string | null
          created_at: string | null
          id: number
          image_url: string | null
          is_active: boolean | null
          link_url: string | null
          position: number
          price_text: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          badge_text?: string | null
          created_at?: string | null
          id?: number
          image_url?: string | null
          is_active?: boolean | null
          link_url?: string | null
          position?: number
          price_text?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          badge_text?: string | null
          created_at?: string | null
          id?: number
          image_url?: string | null
          is_active?: boolean | null
          link_url?: string | null
          position?: number
          price_text?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      leads: {
        Row: {
          created_at: string | null
          email: string
          empresa: string | null
          id: string
          nome: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          empresa?: string | null
          id?: string
          nome?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          empresa?: string | null
          id?: string
          nome?: string | null
        }
        Relationships: []
      }
      medidas_override: {
        Row: {
          altura_cm: number | null
          atualizado_em: string
          atualizado_por: string | null
          codigo_amigavel: string
          fator_compressao: number | null
          ignorar_calibracao: boolean
          largura_cm: number | null
          observacao: string | null
          peso_g: number | null
          profundidade_cm: number | null
          vol_efetivo_un_cm3: number | null
        }
        ComputedFields: never
        Insert: {
          altura_cm?: number | null
          atualizado_em?: string
          atualizado_por?: string | null
          codigo_amigavel: string
          fator_compressao?: number | null
          ignorar_calibracao?: boolean
          largura_cm?: number | null
          observacao?: string | null
          peso_g?: number | null
          profundidade_cm?: number | null
          vol_efetivo_un_cm3?: number | null
        }
        Update: {
          altura_cm?: number | null
          atualizado_em?: string
          atualizado_por?: string | null
          codigo_amigavel?: string
          fator_compressao?: number | null
          ignorar_calibracao?: boolean
          largura_cm?: number | null
          observacao?: string | null
          peso_g?: number | null
          profundidade_cm?: number | null
          vol_efetivo_un_cm3?: number | null
        }
        Relationships: []
      }
      mockup_cenas: {
        Row: {
          cena_url: string
          criado_em: string
          visao_id: string
        }
        ComputedFields: never
        Insert: {
          cena_url: string
          criado_em?: string
          visao_id: string
        }
        Update: {
          cena_url?: string
          criado_em?: string
          visao_id?: string
        }
        Relationships: []
      }
      mockup_geracoes: {
        Row: {
          cliente: string | null
          criado_em: string
          id: string
          imagem_path: string
          modelo: string
          produto_codigo: string | null
          produto_nome: string | null
          tecnica: string
          tokens_entrada: number | null
          tokens_saida: number | null
          tokens_total: number | null
          user_id: string
          uso: Json | null
          vendedor_nome: string | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          criado_em?: string
          id?: string
          imagem_path: string
          modelo: string
          produto_codigo?: string | null
          produto_nome?: string | null
          tecnica: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
          tokens_total?: number | null
          user_id: string
          uso?: Json | null
          vendedor_nome?: string | null
        }
        Update: {
          cliente?: string | null
          criado_em?: string
          id?: string
          imagem_path?: string
          modelo?: string
          produto_codigo?: string | null
          produto_nome?: string | null
          tecnica?: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
          tokens_total?: number | null
          user_id?: string
          uso?: Json | null
          vendedor_nome?: string | null
        }
        Relationships: []
      }
      mockup_ia_prompts: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          prompt: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          prompt: string
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          prompt?: string
        }
        Relationships: [
          {
            foreignKeyName: "mockup_ia_prompts_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "admin_users"
            referencedColumns: ["id"]
          },
        ]
      }
      mockup_simulador_usos: {
        Row: {
          codigo_prefixo: string
          criado_em: string
          id: string
          produto_codigo: string
          produto_id: string | null
          produto_nome: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_prefixo: string
          criado_em?: string
          id?: string
          produto_codigo: string
          produto_id?: string | null
          produto_nome?: string | null
          user_id?: string
        }
        Update: {
          codigo_prefixo?: string
          criado_em?: string
          id?: string
          produto_codigo?: string
          produto_id?: string | null
          produto_nome?: string | null
          user_id?: string
        }
        Relationships: []
      }
      product_collection_items: {
        Row: {
          codigo_prefixo: string
          collection_id: string
          created_at: string
          id: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          codigo_prefixo: string
          collection_id: string
          created_at?: string
          id?: string
          ordem?: number
        }
        Update: {
          codigo_prefixo?: string
          collection_id?: string
          created_at?: string
          id?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "product_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      product_collections: {
        Row: {
          ativo: boolean
          cor_destaque: string | null
          created_at: string
          descricao: string | null
          id: string
          nome: string
          ordem: number
          slug: string
          titulo_destaque: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor_destaque?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          ordem?: number
          slug: string
          titulo_destaque?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cor_destaque?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          ordem?: number
          slug?: string
          titulo_destaque?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      product_spotlight_categories: {
        Row: {
          category_id: string
          created_at: string | null
          id: string
          position: number | null
          product_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string | null
          id?: string
          position?: number | null
          product_id: string
        }
        Update: {
          category_id?: string
          created_at?: string | null
          id?: string
          position?: number | null
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_spotlight_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "spotlight_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_spotlight_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products_cache"
            referencedColumns: ["id"]
          },
        ]
      }
      products_cache: {
        Row: {
          altura: number | null
          ativo: boolean | null
          busca: string | null
          campos_manuais: string[]
          categoria: string | null
          categoria_manual: string | null
          codigo_amigavel: string
          codigo_prefixo: string | null
          cor: string | null
          created_at: string | null
          descricao: string | null
          estoque: number | null
          estoque_total: number | null
          featured_position: number | null
          has_image: boolean | null
          id: string
          image_url: string | null
          image_urls: string[] | null
          is_featured: boolean | null
          is_hidden: boolean | null
          is_variante: boolean | null
          largura: number | null
          marca: string | null
          nome: string
          peso: number | null
          popularidade: number
          preco_base: number | null
          preco_custo: number | null
          preco_custo_manual: boolean
          preco_faixas: Json | null
          produto_pai: string | null
          profundidade: number | null
          site_link: string | null
          slug: string | null
          sort_estoque: number | null
          tabela_precos: Json | null
          ultima_sync: string | null
          updated_at: string | null
          variantes: Json | null
          variantes_count: number | null
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          ativo?: boolean | null
          busca?: string | null
          campos_manuais?: string[]
          categoria?: string | null
          categoria_manual?: string | null
          codigo_amigavel: string
          codigo_prefixo?: string | null
          cor?: string | null
          created_at?: string | null
          descricao?: string | null
          estoque?: number | null
          estoque_total?: number | null
          featured_position?: number | null
          has_image?: boolean | null
          id?: string
          image_url?: string | null
          image_urls?: string[] | null
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_variante?: boolean | null
          largura?: number | null
          marca?: string | null
          nome: string
          peso?: number | null
          popularidade?: number
          preco_base?: number | null
          preco_custo?: number | null
          preco_custo_manual?: boolean
          preco_faixas?: Json | null
          produto_pai?: string | null
          profundidade?: number | null
          site_link?: string | null
          slug?: string | null
          sort_estoque?: number | null
          tabela_precos?: Json | null
          ultima_sync?: string | null
          updated_at?: string | null
          variantes?: Json | null
          variantes_count?: number | null
        }
        Update: {
          altura?: number | null
          ativo?: boolean | null
          busca?: string | null
          campos_manuais?: string[]
          categoria?: string | null
          categoria_manual?: string | null
          codigo_amigavel?: string
          codigo_prefixo?: string | null
          cor?: string | null
          created_at?: string | null
          descricao?: string | null
          estoque?: number | null
          estoque_total?: number | null
          featured_position?: number | null
          has_image?: boolean | null
          id?: string
          image_url?: string | null
          image_urls?: string[] | null
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_variante?: boolean | null
          largura?: number | null
          marca?: string | null
          nome?: string
          peso?: number | null
          popularidade?: number
          preco_base?: number | null
          preco_custo?: number | null
          preco_custo_manual?: boolean
          preco_faixas?: Json | null
          produto_pai?: string | null
          profundidade?: number | null
          site_link?: string | null
          slug?: string | null
          sort_estoque?: number | null
          tabela_precos?: Json | null
          ultima_sync?: string | null
          updated_at?: string | null
          variantes?: Json | null
          variantes_count?: number | null
        }
        Relationships: []
      }
      produto_acessos: {
        Row: {
          acessos: number
          codigo_prefixo: string
          dia: string
        }
        ComputedFields: never
        Insert: {
          acessos?: number
          codigo_prefixo: string
          dia?: string
        }
        Update: {
          acessos?: number
          codigo_prefixo?: string
          dia?: string
        }
        Relationships: []
      }
      sistema_ajustes_estoque: {
        Row: {
          codigo_composto: string | null
          created_at: string
          created_by: string | null
          id: string
          motivo: string | null
          orcamento_id: string | null
          pedido_id: string | null
          produto_id: string | null
          quantidade: number
          tipo: string
          variante_slug: string | null
        }
        ComputedFields: never
        Insert: {
          codigo_composto?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string | null
          orcamento_id?: string | null
          pedido_id?: string | null
          produto_id?: string | null
          quantidade: number
          tipo: string
          variante_slug?: string | null
        }
        Update: {
          codigo_composto?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string | null
          orcamento_id?: string | null
          pedido_id?: string | null
          produto_id?: string | null
          quantidade?: number
          tipo?: string
          variante_slug?: string | null
        }
        Relationships: []
      }
      sistema_auditoria: {
        Row: {
          acao: string
          created_at: string
          detalhes: NonNullable<Json>
          entidade: string
          entidade_id: string | null
          entidade_numero: string | null
          id: string
          usuario_email: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          created_at?: string
          detalhes?: NonNullable<Json>
          entidade: string
          entidade_id?: string | null
          entidade_numero?: string | null
          id?: string
          usuario_email?: string | null
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string
          detalhes?: NonNullable<Json>
          entidade?: string
          entidade_id?: string | null
          entidade_numero?: string | null
          id?: string
          usuario_email?: string | null
          usuario_id?: string | null
        }
        Relationships: []
      }
      sistema_calcme_item_arquivos: {
        Row: {
          calcme_item_id: string
          categoria: string | null
          created_at: string
          file_hash: string | null
          file_name: string | null
          id: string
          is_operation_file: boolean
          is_order_file: boolean
          is_production_file: boolean
          item_id: string
          pedido_id: string
          raw: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calcme_item_id: string
          categoria?: string | null
          created_at?: string
          file_hash?: string | null
          file_name?: string | null
          id?: string
          is_operation_file?: boolean
          is_order_file?: boolean
          is_production_file?: boolean
          item_id: string
          pedido_id: string
          raw?: Json | null
          updated_at?: string
        }
        Update: {
          calcme_item_id?: string
          categoria?: string | null
          created_at?: string
          file_hash?: string | null
          file_name?: string | null
          id?: string
          is_operation_file?: boolean
          is_order_file?: boolean
          is_production_file?: boolean
          item_id?: string
          pedido_id?: string
          raw?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_item_arquivos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_calcme_item_arquivos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_calcme_item_arquivos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
        ]
      }
      sistema_calcme_itens: {
        Row: {
          calcme_item_id: string
          calcme_item_idint: number | null
          calcme_produto_id: string | null
          calcme_produto_idint: number | null
          created_at: string
          descricao: string | null
          id: string
          item_id: string | null
          nome: string | null
          observacoes: string | null
          pedido_id: string
          quantidade: number | null
          raw: Json | null
          updated_at: string
          valor_total: number | null
          valor_unitario: number | null
        }
        ComputedFields: never
        Insert: {
          calcme_item_id: string
          calcme_item_idint?: number | null
          calcme_produto_id?: string | null
          calcme_produto_idint?: number | null
          created_at?: string
          descricao?: string | null
          id?: string
          item_id?: string | null
          nome?: string | null
          observacoes?: string | null
          pedido_id: string
          quantidade?: number | null
          raw?: Json | null
          updated_at?: string
          valor_total?: number | null
          valor_unitario?: number | null
        }
        Update: {
          calcme_item_id?: string
          calcme_item_idint?: number | null
          calcme_produto_id?: string | null
          calcme_produto_idint?: number | null
          created_at?: string
          descricao?: string | null
          id?: string
          item_id?: string | null
          nome?: string | null
          observacoes?: string | null
          pedido_id?: string
          quantidade?: number | null
          raw?: Json | null
          updated_at?: string
          valor_total?: number | null
          valor_unitario?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_calcme_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
        ]
      }
      sistema_calcme_sync_log: {
        Row: {
          detalhes: Json | null
          errors: number
          found: number
          id: string
          ignored: number
          imported: number
          status: string
          synced_at: string
          updated: number
        }
        ComputedFields: never
        Insert: {
          detalhes?: Json | null
          errors?: number
          found?: number
          id?: string
          ignored?: number
          imported?: number
          status?: string
          synced_at?: string
          updated?: number
        }
        Update: {
          detalhes?: Json | null
          errors?: number
          found?: number
          id?: string
          ignored?: number
          imported?: number
          status?: string
          synced_at?: string
          updated?: number
        }
        Relationships: []
      }
      sistema_calcme_venda_itens: {
        Row: {
          calcme_item_id: string
          calcme_produto_id: string | null
          comissao_pct: number | null
          created_at: string
          custo_unitario: number | null
          id: string
          imposto_pct: number | null
          produto_nome: string | null
          quantidade: number
          raw: Json | null
          taxa_cartao_pct: number | null
          terceirizada_unit: number | null
          updated_at: string
          valor_total: number
          valor_unitario: number
          venda_id: string
        }
        ComputedFields: never
        Insert: {
          calcme_item_id: string
          calcme_produto_id?: string | null
          comissao_pct?: number | null
          created_at?: string
          custo_unitario?: number | null
          id?: string
          imposto_pct?: number | null
          produto_nome?: string | null
          quantidade?: number
          raw?: Json | null
          taxa_cartao_pct?: number | null
          terceirizada_unit?: number | null
          updated_at?: string
          valor_total?: number
          valor_unitario?: number
          venda_id: string
        }
        Update: {
          calcme_item_id?: string
          calcme_produto_id?: string | null
          comissao_pct?: number | null
          created_at?: string
          custo_unitario?: number | null
          id?: string
          imposto_pct?: number | null
          produto_nome?: string | null
          quantidade?: number
          raw?: Json | null
          taxa_cartao_pct?: number | null
          terceirizada_unit?: number | null
          updated_at?: string
          valor_total?: number
          valor_unitario?: number
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_venda_itens_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_calcme_vendas: {
        Row: {
          calcme_order_id: string
          calcme_order_idint: number | null
          canal: string | null
          cancelado: boolean
          cliente_nome: string | null
          comissao_pct: number | null
          conferido_em: string | null
          conferido_por: string | null
          created_at: string
          data: string | null
          id: string
          imposto_pct: number | null
          itens_sincronizados_em: string | null
          meio_pagamento_id: string | null
          observacoes: string | null
          pedido_id: string | null
          raw: Json | null
          status_titulo: string | null
          synced_at: string
          taxa_cartao_pct: number | null
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          calcme_order_id: string
          calcme_order_idint?: number | null
          canal?: string | null
          cancelado?: boolean
          cliente_nome?: string | null
          comissao_pct?: number | null
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          data?: string | null
          id?: string
          imposto_pct?: number | null
          itens_sincronizados_em?: string | null
          meio_pagamento_id?: string | null
          observacoes?: string | null
          pedido_id?: string | null
          raw?: Json | null
          status_titulo?: string | null
          synced_at?: string
          taxa_cartao_pct?: number | null
          valor_total?: number
        }
        Update: {
          calcme_order_id?: string
          calcme_order_idint?: number | null
          canal?: string | null
          cancelado?: boolean
          cliente_nome?: string | null
          comissao_pct?: number | null
          conferido_em?: string | null
          conferido_por?: string | null
          created_at?: string
          data?: string | null
          id?: string
          imposto_pct?: number | null
          itens_sincronizados_em?: string | null
          meio_pagamento_id?: string | null
          observacoes?: string | null
          pedido_id?: string | null
          raw?: Json | null
          status_titulo?: string | null
          synced_at?: string
          taxa_cartao_pct?: number | null
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_vendas_meio_pagamento_id_fkey"
            columns: ["meio_pagamento_id"]
            isOneToOne: false
            referencedRelation: "sistema_meios_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_calcme_vendas_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_calcme_vendas_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
        ]
      }
      sistema_clientes: {
        Row: {
          contatos: NonNullable<Json>
          created_at: string
          documento: string
          enderecos: NonNullable<Json>
          id: string
          ie: string | null
          nome: string
          observacoes: string | null
          razao_social: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contatos?: NonNullable<Json>
          created_at?: string
          documento: string
          enderecos?: NonNullable<Json>
          id?: string
          ie?: string | null
          nome: string
          observacoes?: string | null
          razao_social?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          contatos?: NonNullable<Json>
          created_at?: string
          documento?: string
          enderecos?: NonNullable<Json>
          id?: string
          ie?: string | null
          nome?: string
          observacoes?: string | null
          razao_social?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      sistema_compras: {
        Row: {
          criado_em: string
          criado_por_nome: string | null
          fornecedor: string
          id: string
          impresso_em: string | null
          impresso_por: string | null
          numero: number
          observacao: string | null
          recebido_em: string | null
          recebido_por: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por_nome?: string | null
          fornecedor: string
          id?: string
          impresso_em?: string | null
          impresso_por?: string | null
          numero?: never
          observacao?: string | null
          recebido_em?: string | null
          recebido_por?: string | null
        }
        Update: {
          criado_em?: string
          criado_por_nome?: string | null
          fornecedor?: string
          id?: string
          impresso_em?: string | null
          impresso_por?: string | null
          numero?: never
          observacao?: string | null
          recebido_em?: string | null
          recebido_por?: string | null
        }
        Relationships: []
      }
      sistema_compras_itens: {
        Row: {
          cliente: string | null
          compra_id: string
          conferido_em: string | null
          conferido_por: string | null
          foto_url: string | null
          id: string
          ordem: number
          pedido_numero: string | null
          producao_item_id: string | null
          produto_nome: string
          qtd_recebida: number | null
          quantidade: number
          sku: string | null
          variacao: string | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          compra_id: string
          conferido_em?: string | null
          conferido_por?: string | null
          foto_url?: string | null
          id?: string
          ordem?: number
          pedido_numero?: string | null
          producao_item_id?: string | null
          produto_nome: string
          qtd_recebida?: number | null
          quantidade: number
          sku?: string | null
          variacao?: string | null
        }
        Update: {
          cliente?: string | null
          compra_id?: string
          conferido_em?: string | null
          conferido_por?: string | null
          foto_url?: string | null
          id?: string
          ordem?: number
          pedido_numero?: string | null
          producao_item_id?: string | null
          produto_nome?: string
          qtd_recebida?: number | null
          quantidade?: number
          sku?: string | null
          variacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_compras_itens_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "sistema_compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_compras_itens_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_compras_itens_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
        ]
      }
      sistema_compras_precos: {
        Row: {
          compra_item_id: string
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          compra_item_id: string
          valor_unitario: number
        }
        Update: {
          compra_item_id?: string
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_compras_precos_compra_item_id_fkey"
            columns: ["compra_item_id"]
            isOneToOne: true
            referencedRelation: "sistema_compras_itens"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_compras_valores: {
        Row: {
          atualizado_em: string
          producao_item_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          producao_item_id: string
          valor: number
        }
        Update: {
          atualizado_em?: string
          producao_item_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_compras_valores_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: true
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_compras_valores_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: true
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
        ]
      }
      sistema_config: {
        Row: {
          chave: string
          updated_at: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          updated_at?: string
          valor: string
        }
        Update: {
          chave?: string
          updated_at?: string
          valor?: string
        }
        Relationships: []
      }
      sistema_cotacoes_frete: {
        Row: {
          cotado_em: string
          cotado_por: string | null
          escolhida: boolean
          id: string
          link_cotacao: string | null
          observacoes: string | null
          orcamento_id: string | null
          pedido_id: string | null
          prazo_dias: number | null
          print_url: string | null
          transportadora_id: string | null
          transportadora_nome: string | null
          valido_ate: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cotado_em?: string
          cotado_por?: string | null
          escolhida?: boolean
          id?: string
          link_cotacao?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          pedido_id?: string | null
          prazo_dias?: number | null
          print_url?: string | null
          transportadora_id?: string | null
          transportadora_nome?: string | null
          valido_ate?: string | null
          valor: number
        }
        Update: {
          cotado_em?: string
          cotado_por?: string | null
          escolhida?: boolean
          id?: string
          link_cotacao?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          pedido_id?: string | null
          prazo_dias?: number | null
          print_url?: string | null
          transportadora_id?: string | null
          transportadora_nome?: string | null
          valido_ate?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_cotacoes_frete_cotado_por_fkey"
            columns: ["cotado_por"]
            isOneToOne: false
            referencedRelation: "sistema_vendedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_cotacoes_frete_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "sistema_orcamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_cotacoes_frete_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_cotacoes_frete_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
          {
            foreignKeyName: "sistema_cotacoes_frete_transportadora_id_fkey"
            columns: ["transportadora_id"]
            isOneToOne: false
            referencedRelation: "sistema_transportadoras"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_custo_produto: {
        Row: {
          atualizado_por: string | null
          calcme_produto_id: string | null
          created_at: string
          custo_unitario: number
          id: string
          nome_chave: string | null
          observacoes: string | null
          origem: string
          produto_nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          atualizado_por?: string | null
          calcme_produto_id?: string | null
          created_at?: string
          custo_unitario: number
          id?: string
          nome_chave?: never
          observacoes?: string | null
          origem?: string
          produto_nome: string
          updated_at?: string
        }
        Update: {
          atualizado_por?: string | null
          calcme_produto_id?: string | null
          created_at?: string
          custo_unitario?: number
          id?: string
          nome_chave?: never
          observacoes?: string | null
          origem?: string
          produto_nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      sistema_despesa_categorias: {
        Row: {
          ativo: boolean
          cor: string | null
          created_at: string
          deduzida_na_venda: boolean
          grupo: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          deduzida_na_venda?: boolean
          grupo?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          deduzida_na_venda?: boolean
          grupo?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      sistema_despesas: {
        Row: {
          calcme_bill_id: string | null
          categoria_id: string | null
          created_at: string
          criado_por: string | null
          data: string
          descricao: string
          documento: string | null
          fornecedor_id: string | null
          id: string
          meio_pagamento_id: string | null
          observacoes: string | null
          origem: string
          pago: boolean
          updated_at: string
          valor: number
          venda_id: string | null
        }
        ComputedFields: never
        Insert: {
          calcme_bill_id?: string | null
          categoria_id?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          descricao: string
          documento?: string | null
          fornecedor_id?: string | null
          id?: string
          meio_pagamento_id?: string | null
          observacoes?: string | null
          origem?: string
          pago?: boolean
          updated_at?: string
          valor: number
          venda_id?: string | null
        }
        Update: {
          calcme_bill_id?: string | null
          categoria_id?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          descricao?: string
          documento?: string | null
          fornecedor_id?: string | null
          id?: string
          meio_pagamento_id?: string | null
          observacoes?: string | null
          origem?: string
          pago?: boolean
          updated_at?: string
          valor?: number
          venda_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_despesas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "sistema_despesa_categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_despesas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_despesas_meio_pagamento_id_fkey"
            columns: ["meio_pagamento_id"]
            isOneToOne: false
            referencedRelation: "sistema_meios_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_despesas_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_etiquetas: {
        Row: {
          ativo: boolean
          cor: string | null
          created_at: string
          id: string
          nome: string
          nome_norm: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          id?: string
          nome: string
          nome_norm?: never
        }
        Update: {
          ativo?: boolean
          cor?: string | null
          created_at?: string
          id?: string
          nome?: string
          nome_norm?: never
        }
        Relationships: []
      }
      sistema_financeiro_config: {
        Row: {
          comissao_pct: number
          custo_fixo_mensal: number
          id: boolean
          imposto_pct: number
          taxa_cartao_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comissao_pct?: number
          custo_fixo_mensal?: number
          id?: boolean
          imposto_pct?: number
          taxa_cartao_pct?: number
          updated_at?: string
        }
        Update: {
          comissao_pct?: number
          custo_fixo_mensal?: number
          id?: boolean
          imposto_pct?: number
          taxa_cartao_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      sistema_financeiro_sync_log: {
        Row: {
          contas: number
          detalhes: Json | null
          errors: number
          id: string
          itens: number
          status: string
          synced_at: string
          vendas: number
        }
        ComputedFields: never
        Insert: {
          contas?: number
          detalhes?: Json | null
          errors?: number
          id?: string
          itens?: number
          status: string
          synced_at?: string
          vendas?: number
        }
        Update: {
          contas?: number
          detalhes?: Json | null
          errors?: number
          id?: string
          itens?: number
          status?: string
          synced_at?: string
          vendas?: number
        }
        Relationships: []
      }
      sistema_fornecedores: {
        Row: {
          ativo: boolean
          cidade: string | null
          contato: string | null
          created_at: string
          email: string | null
          id: string
          nome: string
          observacoes: string | null
          prazo_padrao_dias: number | null
          telefone: string | null
          tipo: string
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cidade?: string | null
          contato?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          prazo_padrao_dias?: number | null
          telefone?: string | null
          tipo?: string
          uf?: string | null
        }
        Update: {
          ativo?: boolean
          cidade?: string | null
          contato?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          prazo_padrao_dias?: number | null
          telefone?: string | null
          tipo?: string
          uf?: string | null
        }
        Relationships: []
      }
      sistema_item_financeiro: {
        Row: {
          atualizado_em: string
          custo_personalizacao_unit: number
          custo_unitario: number | null
          item_id: string
          pedido_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          custo_personalizacao_unit?: number
          custo_unitario?: number | null
          item_id: string
          pedido_id: string
        }
        Update: {
          atualizado_em?: string
          custo_personalizacao_unit?: number
          custo_unitario?: number | null
          item_id?: string
          pedido_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_item_financeiro_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_item_financeiro_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
        ]
      }
      sistema_item_historico: {
        Row: {
          created_at: string
          id: string
          observacao: string | null
          pedido_item_id: string
          status_anterior:
            | Database["public"]["Enums"]["status_item_producao"]
            | null
          status_novo: Database["public"]["Enums"]["status_item_producao"]
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          observacao?: string | null
          pedido_item_id: string
          status_anterior?:
            | Database["public"]["Enums"]["status_item_producao"]
            | null
          status_novo: Database["public"]["Enums"]["status_item_producao"]
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          observacao?: string | null
          pedido_item_id?: string
          status_anterior?:
            | Database["public"]["Enums"]["status_item_producao"]
            | null
          status_novo?: Database["public"]["Enums"]["status_item_producao"]
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_item_historico_pedido_item_id_fkey"
            columns: ["pedido_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedido_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_item_historico_pedido_item_id_fkey"
            columns: ["pedido_item_id"]
            isOneToOne: false
            referencedRelation: "vw_fora_de_casa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_item_historico_pedido_item_id_fkey"
            columns: ["pedido_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pendentes_compra"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_meios_pagamento: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          meta: Json | null
          nome: string
          taxa_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome: string
          taxa_pct?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome?: string
          taxa_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      sistema_op_terceirizada_links: {
        Row: {
          conteudo: NonNullable<Json>
          criado_em: string
          criado_por: string | null
          dimensao_cm: number
          dimensao_tipo: string
          expira_em: string
          id: string
          producao_item_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          dimensao_cm: number
          dimensao_tipo: string
          expira_em?: string
          id?: string
          producao_item_id: string
        }
        Update: {
          conteudo?: NonNullable<Json>
          criado_em?: string
          criado_por?: string | null
          dimensao_cm?: number
          dimensao_tipo?: string
          expira_em?: string
          id?: string
          producao_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_op_terceirizada_links_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_op_terceirizada_links_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
        ]
      }
      sistema_orcamento: {
        Row: {
          categoria_id: string
          competencia: string
          created_at: string
          id: string
          observacoes: string | null
          previsto: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria_id: string
          competencia: string
          created_at?: string
          id?: string
          observacoes?: string | null
          previsto?: number
          updated_at?: string
        }
        Update: {
          categoria_id?: string
          competencia?: string
          created_at?: string
          id?: string
          observacoes?: string | null
          previsto?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_orcamento_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "sistema_despesa_categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_orcamentos: {
        Row: {
          anexo_url: string | null
          aprovado_em: string | null
          busca_texto: string | null
          cliente_id: string | null
          cliente_snapshot: Json | null
          contato_email: string | null
          contato_nome: string | null
          contato_telefone: string | null
          created_at: string
          data_despachar_ate: string | null
          data_produzir_ate: string | null
          frete_tipo: string | null
          frete_valor: number
          id: string
          itens: NonNullable<Json>
          numero: string
          observacoes: string | null
          origem_id: string | null
          pagamento_id: string | null
          prazo_entrega: number | null
          prazo_entrega_ate: number | null
          prazo_producao_dias: number
          status: string
          subtotal: number
          transportadora_id: string | null
          updated_at: string
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anexo_url?: string | null
          aprovado_em?: string | null
          busca_texto?: string | null
          cliente_id?: string | null
          cliente_snapshot?: Json | null
          contato_email?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          created_at?: string
          data_despachar_ate?: string | null
          data_produzir_ate?: string | null
          frete_tipo?: string | null
          frete_valor?: number
          id?: string
          itens?: NonNullable<Json>
          numero: string
          observacoes?: string | null
          origem_id?: string | null
          pagamento_id?: string | null
          prazo_entrega?: number | null
          prazo_entrega_ate?: number | null
          prazo_producao_dias?: number
          status?: string
          subtotal?: number
          transportadora_id?: string | null
          updated_at?: string
          vendedor_id?: string | null
        }
        Update: {
          anexo_url?: string | null
          aprovado_em?: string | null
          busca_texto?: string | null
          cliente_id?: string | null
          cliente_snapshot?: Json | null
          contato_email?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          created_at?: string
          data_despachar_ate?: string | null
          data_produzir_ate?: string | null
          frete_tipo?: string | null
          frete_valor?: number
          id?: string
          itens?: NonNullable<Json>
          numero?: string
          observacoes?: string | null
          origem_id?: string | null
          pagamento_id?: string | null
          prazo_entrega?: number | null
          prazo_entrega_ate?: number | null
          prazo_producao_dias?: number
          status?: string
          subtotal?: number
          transportadora_id?: string | null
          updated_at?: string
          vendedor_id?: string | null
        }
        Relationships: []
      }
      sistema_origens: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          meta: Json | null
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      sistema_pedido_financeiro: {
        Row: {
          atualizado_em: string
          custo_personalizacao: number
          custo_produto: number | null
          frete: number | null
          pedido_id: string
          taxa_cartao_pct: number | null
          valor_recebido: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          custo_personalizacao?: number
          custo_produto?: number | null
          frete?: number | null
          pedido_id: string
          taxa_cartao_pct?: number | null
          valor_recebido?: number
        }
        Update: {
          atualizado_em?: string
          custo_personalizacao?: number
          custo_produto?: number | null
          frete?: number | null
          pedido_id?: string
          taxa_cartao_pct?: number | null
          valor_recebido?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_pedido_financeiro_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_financeiro_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: true
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
        ]
      }
      sistema_pedido_itens: {
        Row: {
          arte_aprovada_em: string | null
          codigo_composto: string | null
          compra_confirmada_em: string | null
          created_at: string
          data_entrega_item: string | null
          descricao_personalizacao: string | null
          enviado_terceiro_em: string | null
          fornecedor_compra_id: string | null
          id: string
          imagem_catalogo_url: string | null
          local_producao: Database["public"]["Enums"]["local_producao_tipo"]
          mockup_url: string | null
          nome: string
          nota_fiscal_compra: string | null
          observacoes: string | null
          ordem: number
          origem_estoque: string
          pedido_id: string
          previsao_retorno: string | null
          produto_cache_id: string | null
          produto_custom_id: string | null
          qtd_enviada: number | null
          qtd_retornada: number | null
          quantidade: number
          retornado_terceiro_em: string | null
          status: Database["public"]["Enums"]["status_item_producao"]
          tecnica_id: string | null
          terceirizada_id: string | null
          updated_at: string
          valor_total: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          arte_aprovada_em?: string | null
          codigo_composto?: string | null
          compra_confirmada_em?: string | null
          created_at?: string
          data_entrega_item?: string | null
          descricao_personalizacao?: string | null
          enviado_terceiro_em?: string | null
          fornecedor_compra_id?: string | null
          id?: string
          imagem_catalogo_url?: string | null
          local_producao?: Database["public"]["Enums"]["local_producao_tipo"]
          mockup_url?: string | null
          nome: string
          nota_fiscal_compra?: string | null
          observacoes?: string | null
          ordem?: number
          origem_estoque?: string
          pedido_id: string
          previsao_retorno?: string | null
          produto_cache_id?: string | null
          produto_custom_id?: string | null
          qtd_enviada?: number | null
          qtd_retornada?: number | null
          quantidade: number
          retornado_terceiro_em?: string | null
          status?: Database["public"]["Enums"]["status_item_producao"]
          tecnica_id?: string | null
          terceirizada_id?: string | null
          updated_at?: string
          valor_total?: never
          valor_unitario?: number
        }
        Update: {
          arte_aprovada_em?: string | null
          codigo_composto?: string | null
          compra_confirmada_em?: string | null
          created_at?: string
          data_entrega_item?: string | null
          descricao_personalizacao?: string | null
          enviado_terceiro_em?: string | null
          fornecedor_compra_id?: string | null
          id?: string
          imagem_catalogo_url?: string | null
          local_producao?: Database["public"]["Enums"]["local_producao_tipo"]
          mockup_url?: string | null
          nome?: string
          nota_fiscal_compra?: string | null
          observacoes?: string | null
          ordem?: number
          origem_estoque?: string
          pedido_id?: string
          previsao_retorno?: string | null
          produto_cache_id?: string | null
          produto_custom_id?: string | null
          qtd_enviada?: number | null
          qtd_retornada?: number | null
          quantidade?: number
          retornado_terceiro_em?: string | null
          status?: Database["public"]["Enums"]["status_item_producao"]
          tecnica_id?: string | null
          terceirizada_id?: string | null
          updated_at?: string
          valor_total?: never
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "sistema_pedido_itens_fornecedor_compra_id_fkey"
            columns: ["fornecedor_compra_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_produto_cache_id_fkey"
            columns: ["produto_cache_id"]
            isOneToOne: false
            referencedRelation: "products_cache"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_produto_custom_id_fkey"
            columns: ["produto_custom_id"]
            isOneToOne: false
            referencedRelation: "sistema_produtos_custom"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_tecnica_id_fkey"
            columns: ["tecnica_id"]
            isOneToOne: false
            referencedRelation: "sistema_tecnicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_pedido_itens_terceirizada_id_fkey"
            columns: ["terceirizada_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_pedidos: {
        Row: {
          anexos: NonNullable<Json>
          calcme_data_entrega: string | null
          calcme_order_id: string | null
          calcme_order_idint: number | null
          calcme_raw: Json | null
          calcme_status: string | null
          calcme_synced_at: string | null
          calcme_vendedor_nome: string | null
          cliente_id: string | null
          cliente_snapshot: Json | null
          comprovante_pagamento_url: string | null
          contato_email: string | null
          contato_nome: string | null
          contato_telefone: string | null
          created_at: string
          data_despachar_ate: string | null
          data_produzir_ate: string | null
          frete_tipo: string | null
          frete_valor: number
          id: string
          itens: NonNullable<Json>
          numero: string
          observacoes: string | null
          orcamento_id: string | null
          pagamento_id: string | null
          pago_integral: boolean
          pago_integral_em: string | null
          pago_integral_por: string | null
          prazo_entrega: number | null
          prazo_producao_dias: number
          status: string
          subtotal: number
          total: number
          transportadora_id: string | null
          updated_at: string
          vendedor_id: string | null
          versao: number
          volumes: NonNullable<Json>
          volumes_responsavel: string | null
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          calcme_data_entrega?: string | null
          calcme_order_id?: string | null
          calcme_order_idint?: number | null
          calcme_raw?: Json | null
          calcme_status?: string | null
          calcme_synced_at?: string | null
          calcme_vendedor_nome?: string | null
          cliente_id?: string | null
          cliente_snapshot?: Json | null
          comprovante_pagamento_url?: string | null
          contato_email?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          created_at?: string
          data_despachar_ate?: string | null
          data_produzir_ate?: string | null
          frete_tipo?: string | null
          frete_valor?: number
          id?: string
          itens?: NonNullable<Json>
          numero: string
          observacoes?: string | null
          orcamento_id?: string | null
          pagamento_id?: string | null
          pago_integral?: boolean
          pago_integral_em?: string | null
          pago_integral_por?: string | null
          prazo_entrega?: number | null
          prazo_producao_dias?: number
          status?: string
          subtotal?: number
          total?: number
          transportadora_id?: string | null
          updated_at?: string
          vendedor_id?: string | null
          versao?: number
          volumes?: NonNullable<Json>
          volumes_responsavel?: string | null
        }
        Update: {
          anexos?: NonNullable<Json>
          calcme_data_entrega?: string | null
          calcme_order_id?: string | null
          calcme_order_idint?: number | null
          calcme_raw?: Json | null
          calcme_status?: string | null
          calcme_synced_at?: string | null
          calcme_vendedor_nome?: string | null
          cliente_id?: string | null
          cliente_snapshot?: Json | null
          comprovante_pagamento_url?: string | null
          contato_email?: string | null
          contato_nome?: string | null
          contato_telefone?: string | null
          created_at?: string
          data_despachar_ate?: string | null
          data_produzir_ate?: string | null
          frete_tipo?: string | null
          frete_valor?: number
          id?: string
          itens?: NonNullable<Json>
          numero?: string
          observacoes?: string | null
          orcamento_id?: string | null
          pagamento_id?: string | null
          pago_integral?: boolean
          pago_integral_em?: string | null
          pago_integral_por?: string | null
          prazo_entrega?: number | null
          prazo_producao_dias?: number
          status?: string
          subtotal?: number
          total?: number
          transportadora_id?: string | null
          updated_at?: string
          vendedor_id?: string | null
          versao?: number
          volumes?: NonNullable<Json>
          volumes_responsavel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_pedidos_status"
            columns: ["status"]
            isOneToOne: false
            referencedRelation: "sistema_status"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "sistema_pedidos_pago_integral_por_fkey"
            columns: ["pago_integral_por"]
            isOneToOne: false
            referencedRelation: "sistema_vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_producao_anexos: {
        Row: {
          categoria: string
          created_at: string
          id: string
          nome_arquivo: string | null
          pedido_id: string
          producao_item_id: string
          tipo: string
          url: string
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          id?: string
          nome_arquivo?: string | null
          pedido_id: string
          producao_item_id: string
          tipo: string
          url: string
          vendedor_id?: string | null
        }
        Update: {
          categoria?: string
          created_at?: string
          id?: string
          nome_arquivo?: string | null
          pedido_id?: string
          producao_item_id?: string
          tipo?: string
          url?: string
          vendedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_producao_anexos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_anexos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
          {
            foreignKeyName: "sistema_producao_anexos_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_anexos_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
          {
            foreignKeyName: "sistema_producao_anexos_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "sistema_vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_producao_comentarios: {
        Row: {
          autor_email: string | null
          autor_id: string | null
          autor_nome: string | null
          created_at: string
          id: string
          lido_por: string[]
          mencionados: string[]
          mensagem: string
          pedido_id: string | null
          producao_item_id: string
        }
        ComputedFields: never
        Insert: {
          autor_email?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          created_at?: string
          id?: string
          lido_por?: string[]
          mencionados?: string[]
          mensagem: string
          pedido_id?: string | null
          producao_item_id: string
        }
        Update: {
          autor_email?: string | null
          autor_id?: string | null
          autor_nome?: string | null
          created_at?: string
          id?: string
          lido_por?: string[]
          mencionados?: string[]
          mensagem?: string
          pedido_id?: string | null
          producao_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_producao_comentarios_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_comentarios_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
        ]
      }
      sistema_producao_historico: {
        Row: {
          created_at: string
          id: string
          observacao: string | null
          producao_item_id: string
          status_anterior: string | null
          status_novo: string
          usuario_id: string | null
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          observacao?: string | null
          producao_item_id: string
          status_anterior?: string | null
          status_novo: string
          usuario_id?: string | null
          vendedor_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          observacao?: string | null
          producao_item_id?: string
          status_anterior?: string | null
          status_novo?: string
          usuario_id?: string | null
          vendedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_producao_historico_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_historico_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
          {
            foreignKeyName: "sistema_producao_historico_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "sistema_vendedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_producao_itens: {
        Row: {
          arte_aprovada_em: string | null
          coleta_solicitada_em: string | null
          compra_confirmada_em: string | null
          created_at: string
          data_entrega_item: string | null
          descricao_personalizacao: string | null
          enviado_terceiro_em: string | null
          etiqueta_ok: boolean
          fornecedor_compra_id: string | null
          grupo_id: string | null
          id: string
          item_id: string
          local_producao: string
          medidas_ok: boolean
          nota_fiscal_compra: string | null
          observacoes: string | null
          origem_estoque: string
          pagamento_cartao_conferido_em: string | null
          pagamento_ok: boolean
          pedido_id: string
          pix_recebido_integral_em: string | null
          previsao_retorno: string | null
          producao_anexo_em: string | null
          producao_anexo_tipo: string | null
          producao_anexo_url: string | null
          qtd_enviada: number | null
          qtd_retornada: number | null
          retornado_terceiro_em: string | null
          status: string
          tags: string[]
          tecnica_id: string | null
          terceirizada_id: string | null
          terceirizada_nome_livre: string | null
          teste_anexo_url: string | null
          teste_enviado_em: string | null
          updated_at: string
          volumes: Json | null
        }
        ComputedFields: never
        Insert: {
          arte_aprovada_em?: string | null
          coleta_solicitada_em?: string | null
          compra_confirmada_em?: string | null
          created_at?: string
          data_entrega_item?: string | null
          descricao_personalizacao?: string | null
          enviado_terceiro_em?: string | null
          etiqueta_ok?: boolean
          fornecedor_compra_id?: string | null
          grupo_id?: string | null
          id?: string
          item_id: string
          local_producao?: string
          medidas_ok?: boolean
          nota_fiscal_compra?: string | null
          observacoes?: string | null
          origem_estoque?: string
          pagamento_cartao_conferido_em?: string | null
          pagamento_ok?: boolean
          pedido_id: string
          pix_recebido_integral_em?: string | null
          previsao_retorno?: string | null
          producao_anexo_em?: string | null
          producao_anexo_tipo?: string | null
          producao_anexo_url?: string | null
          qtd_enviada?: number | null
          qtd_retornada?: number | null
          retornado_terceiro_em?: string | null
          status?: string
          tags?: string[]
          tecnica_id?: string | null
          terceirizada_id?: string | null
          terceirizada_nome_livre?: string | null
          teste_anexo_url?: string | null
          teste_enviado_em?: string | null
          updated_at?: string
          volumes?: Json | null
        }
        Update: {
          arte_aprovada_em?: string | null
          coleta_solicitada_em?: string | null
          compra_confirmada_em?: string | null
          created_at?: string
          data_entrega_item?: string | null
          descricao_personalizacao?: string | null
          enviado_terceiro_em?: string | null
          etiqueta_ok?: boolean
          fornecedor_compra_id?: string | null
          grupo_id?: string | null
          id?: string
          item_id?: string
          local_producao?: string
          medidas_ok?: boolean
          nota_fiscal_compra?: string | null
          observacoes?: string | null
          origem_estoque?: string
          pagamento_cartao_conferido_em?: string | null
          pagamento_ok?: boolean
          pedido_id?: string
          pix_recebido_integral_em?: string | null
          previsao_retorno?: string | null
          producao_anexo_em?: string | null
          producao_anexo_tipo?: string | null
          producao_anexo_url?: string | null
          qtd_enviada?: number | null
          qtd_retornada?: number | null
          retornado_terceiro_em?: string | null
          status?: string
          tags?: string[]
          tecnica_id?: string | null
          terceirizada_id?: string | null
          terceirizada_nome_livre?: string | null
          teste_anexo_url?: string | null
          teste_enviado_em?: string | null
          updated_at?: string
          volumes?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_producao_itens_status"
            columns: ["status"]
            isOneToOne: false
            referencedRelation: "sistema_status"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "sistema_producao_itens_fornecedor_compra_id_fkey"
            columns: ["fornecedor_compra_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "sistema_pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["pedido_id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_tecnica_id_fkey"
            columns: ["tecnica_id"]
            isOneToOne: false
            referencedRelation: "sistema_tecnicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_terceirizada_id_fkey"
            columns: ["terceirizada_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_produto_orcado: {
        Row: {
          group_key: string
          is_custom: boolean
          ultimo: string | null
          vezes: number
        }
        ComputedFields: never
        Insert: {
          group_key: string
          is_custom: boolean
          ultimo?: string | null
          vezes?: number
        }
        Update: {
          group_key?: string
          is_custom?: boolean
          ultimo?: string | null
          vezes?: number
        }
        Relationships: []
      }
      sistema_produtos_custom: {
        Row: {
          categoria: string | null
          codigo: string
          cor: string | null
          created_at: string
          created_by: string | null
          estoque: number
          id: string
          image_url: string | null
          nome: string
          observacoes: string | null
          parent_id: string | null
          preco_custo: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          codigo: string
          cor?: string | null
          created_at?: string
          created_by?: string | null
          estoque?: number
          id?: string
          image_url?: string | null
          nome: string
          observacoes?: string | null
          parent_id?: string | null
          preco_custo?: number
          updated_at?: string
        }
        Update: {
          categoria?: string | null
          codigo?: string
          cor?: string | null
          created_at?: string
          created_by?: string | null
          estoque?: number
          id?: string
          image_url?: string | null
          nome?: string
          observacoes?: string | null
          parent_id?: string | null
          preco_custo?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_produtos_custom_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "sistema_produtos_custom"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_recebimentos: {
        Row: {
          calcme_bill_id: string | null
          created_at: string
          criado_por: string | null
          data: string
          descricao: string | null
          documento: string | null
          id: string
          meio_pagamento_id: string | null
          observacoes: string | null
          origem: string
          updated_at: string
          valor: number
          venda_id: string | null
        }
        ComputedFields: never
        Insert: {
          calcme_bill_id?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          descricao?: string | null
          documento?: string | null
          id?: string
          meio_pagamento_id?: string | null
          observacoes?: string | null
          origem?: string
          updated_at?: string
          valor: number
          venda_id?: string | null
        }
        Update: {
          calcme_bill_id?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          descricao?: string | null
          documento?: string | null
          id?: string
          meio_pagamento_id?: string | null
          observacoes?: string | null
          origem?: string
          updated_at?: string
          valor?: number
          venda_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sistema_recebimentos_meio_pagamento_id_fkey"
            columns: ["meio_pagamento_id"]
            isOneToOne: false
            referencedRelation: "sistema_meios_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_recebimentos_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_status: {
        Row: {
          ativo: boolean
          coluna_pcp: string
          cor: string
          created_at: string
          escopo: string
          id: string
          nome: string
          ordem: number
          protegido: boolean
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          coluna_pcp?: string
          cor?: string
          created_at?: string
          escopo?: string
          id?: string
          nome: string
          ordem?: number
          protegido?: boolean
          slug: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          coluna_pcp?: string
          cor?: string
          created_at?: string
          escopo?: string
          id?: string
          nome?: string
          ordem?: number
          protegido?: boolean
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      sistema_tecnicas: {
        Row: {
          ativo: boolean
          id: string
          local_padrao: string
          nome: string
          prazo_padrao_dias: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          local_padrao?: string
          nome: string
          prazo_padrao_dias?: number
        }
        Update: {
          ativo?: boolean
          id?: string
          local_padrao?: string
          nome?: string
          prazo_padrao_dias?: number
        }
        Relationships: []
      }
      sistema_terceirizada_usuarios: {
        Row: {
          ativo: boolean
          auth_user_id: string
          created_at: string
          id: string
          terceirizada_id: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          auth_user_id: string
          created_at?: string
          id?: string
          terceirizada_id: string
          usuario: string
        }
        Update: {
          ativo?: boolean
          auth_user_id?: string
          created_at?: string
          id?: string
          terceirizada_id?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "sistema_terceirizada_usuarios_terceirizada_id_fkey"
            columns: ["terceirizada_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_transportadoras: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          meta: Json | null
          nome: string
          prazo_entrega: number | null
          tipo_frete: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome: string
          prazo_entrega?: number | null
          tipo_frete?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome?: string
          prazo_entrega?: number | null
          tipo_frete?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sistema_vendedores: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          meta: Json | null
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          meta?: Json | null
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_content: {
        Row: {
          height_desk: number | null
          height_mob: number | null
          id: string
          label: string | null
          section: string | null
          type: string
          updated_at: string | null
          value: string | null
          width_desk: number | null
          width_mob: number | null
        }
        ComputedFields: never
        Insert: {
          height_desk?: number | null
          height_mob?: number | null
          id: string
          label?: string | null
          section?: string | null
          type?: string
          updated_at?: string | null
          value?: string | null
          width_desk?: number | null
          width_mob?: number | null
        }
        Update: {
          height_desk?: number | null
          height_mob?: number | null
          id?: string
          label?: string | null
          section?: string | null
          type?: string
          updated_at?: string | null
          value?: string | null
          width_desk?: number | null
          width_mob?: number | null
        }
        Relationships: []
      }
      spotlight_categories: {
        Row: {
          active: boolean
          category_type: string
          created_at: string | null
          description: string | null
          id: string
          label: string
          position: number
          slug: string
          tabela_multiplicadores: Json | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          label: string
          position?: number
          slug: string
          tabela_multiplicadores?: Json | null
        }
        Update: {
          active?: boolean
          category_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          label?: string
          position?: number
          slug?: string
          tabela_multiplicadores?: Json | null
        }
        Relationships: []
      }
      spotlight_products: {
        Row: {
          category_slug: string
          created_at: string | null
          id: number
          position: number | null
          product_id: string
        }
        ComputedFields: never
        Insert: {
          category_slug: string
          created_at?: string | null
          id?: number
          position?: number | null
          product_id: string
        }
        Update: {
          category_slug?: string
          created_at?: string | null
          id?: number
          position?: number | null
          product_id?: string
        }
        Relationships: []
      }
      sync_log: {
        Row: {
          erro: string | null
          id: string
          status: string | null
          synced_at: string | null
          total_products: number | null
        }
        ComputedFields: never
        Insert: {
          erro?: string | null
          id?: string
          status?: string | null
          synced_at?: string | null
          total_products?: number | null
        }
        Update: {
          erro?: string | null
          id?: string
          status?: string | null
          synced_at?: string | null
          total_products?: number | null
        }
        Relationships: []
      }
      top10_xbz_ajustes: {
        Row: {
          ativo: boolean
          codigo_prefixo: string
          ordem_override: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo_prefixo: string
          ordem_override?: number | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          codigo_prefixo?: string
          ordem_override?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      topprodutos_categorias_meta: {
        Row: {
          created_at: string
          eyebrow: string | null
          imagem_capa: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eyebrow?: string | null
          imagem_capa?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          eyebrow?: string | null
          imagem_capa?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      topprodutos_curadoria: {
        Row: {
          ativo: boolean
          categoria: string
          cores: NonNullable<Json>
          created_at: string
          descricao_curta: string | null
          descricao_longa: string | null
          destaque: string
          galeria: NonNullable<Json>
          id: string
          imagem_editorial: string | null
          imagem_hover: string | null
          imagem_principal: string | null
          mais_vendido: boolean
          moq: number
          nome: string
          ordem: number
          preco_exibicao: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          cores?: NonNullable<Json>
          created_at?: string
          descricao_curta?: string | null
          descricao_longa?: string | null
          destaque?: string
          galeria?: NonNullable<Json>
          id?: string
          imagem_editorial?: string | null
          imagem_hover?: string | null
          imagem_principal?: string | null
          mais_vendido?: boolean
          moq?: number
          nome: string
          ordem?: number
          preco_exibicao?: number | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          cores?: NonNullable<Json>
          created_at?: string
          descricao_curta?: string | null
          descricao_longa?: string | null
          destaque?: string
          galeria?: NonNullable<Json>
          id?: string
          imagem_editorial?: string | null
          imagem_hover?: string | null
          imagem_principal?: string | null
          mais_vendido?: boolean
          moq?: number
          nome?: string
          ordem?: number
          preco_exibicao?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      trello_attachments: {
        Row: {
          card_id: string
          created_at: string
          file_name: string
          file_url: string
          id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          file_name: string
          file_url: string
          id?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          file_name?: string
          file_url?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_attachments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_board_members: {
        Row: {
          board_id: string
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          board_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_board_members_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "trello_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_boards: {
        Row: {
          background: string | null
          created_at: string
          id: string
          owner_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          background?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          title: string
        }
        Update: {
          background?: string | null
          created_at?: string
          id?: string
          owner_id?: string
          title?: string
        }
        Relationships: []
      }
      trello_card_labels: {
        Row: {
          card_id: string
          label_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          label_id: string
        }
        Update: {
          card_id?: string
          label_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_card_labels_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trello_card_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "trello_labels"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_cards: {
        Row: {
          archived: boolean
          assignee_id: string | null
          board_id: string
          column_id: string
          completed: boolean
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_at: string | null
          has_time: boolean
          id: string
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          assignee_id?: string | null
          board_id: string
          column_id: string
          completed?: boolean
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          has_time?: boolean
          id?: string
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          assignee_id?: string | null
          board_id?: string
          column_id?: string
          completed?: boolean
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          has_time?: boolean
          id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_cards_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "trello_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trello_cards_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "trello_columns"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_checklist_items: {
        Row: {
          card_id: string
          done: boolean
          id: string
          position: number
          text: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          done?: boolean
          id?: string
          position?: number
          text: string
        }
        Update: {
          card_id?: string
          done?: boolean
          id?: string
          position?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_checklist_items_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_columns: {
        Row: {
          board_id: string
          created_at: string
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_columns_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "trello_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_comments: {
        Row: {
          card_id: string
          created_at: string
          id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          text: string
          user_id?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_comments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_labels: {
        Row: {
          board_id: string
          color: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          color: string
          id?: string
          name?: string
        }
        Update: {
          board_id?: string
          color?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_labels_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "trello_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_notifications: {
        Row: {
          body: string | null
          card_id: string | null
          created_at: string
          id: string
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          card_id?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          card_id?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_notifications_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      trello_reminders: {
        Row: {
          card_id: string
          id: string
          remind_at: string
          sent: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          remind_at: string
          sent?: boolean
          user_id?: string
        }
        Update: {
          card_id?: string
          id?: string
          remind_at?: string
          sent?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trello_reminders_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "trello_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      xbz_caixa_master: {
        Row: {
          altura_cm: number | null
          codigo_composto: string
          codigo_xbz: string
          comprimento_cm: number | null
          descricao: string | null
          id: number
          importado_em: string
          importado_por: string | null
          largura_cm: number | null
          motivo_revisao: string | null
          qtd_por_caixa: number | null
          referencia: string
          status_revisao: string
        }
        ComputedFields: never
        Insert: {
          altura_cm?: number | null
          codigo_composto: string
          codigo_xbz: string
          comprimento_cm?: number | null
          descricao?: string | null
          id?: number
          importado_em?: string
          importado_por?: string | null
          largura_cm?: number | null
          motivo_revisao?: string | null
          qtd_por_caixa?: number | null
          referencia: string
          status_revisao?: string
        }
        Update: {
          altura_cm?: number | null
          codigo_composto?: string
          codigo_xbz?: string
          comprimento_cm?: number | null
          descricao?: string | null
          id?: number
          importado_em?: string
          importado_por?: string | null
          largura_cm?: number | null
          motivo_revisao?: string | null
          qtd_por_caixa?: number | null
          referencia?: string
          status_revisao?: string
        }
        Relationships: []
      }
    }
    Views: {
      sistema_venda_item_resultado: {
        Row: {
          calcme_item_id: string | null
          calcme_produto_id: string | null
          comissao_pct: number | null
          comissao_valor: number | null
          custo_fonte: string | null
          custo_total: number | null
          custo_unitario: number | null
          id: string | null
          imposto_pct: number | null
          imposto_valor: number | null
          lucro: number | null
          produto_nome: string | null
          quantidade: number | null
          sem_custo: boolean | null
          taxa_cartao_pct: number | null
          taxa_cartao_valor: number | null
          terceirizada_total: number | null
          terceirizada_unit: number | null
          valor_total: number | null
          valor_unitario: number | null
          venda_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_venda_itens_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_venda_resultado: {
        Row: {
          cmv: number | null
          comissao: number | null
          imposto: number | null
          itens_sem_custo: number | null
          itens_total: number | null
          lucro: number | null
          taxa_cartao: number | null
          terceirizada: number | null
          venda_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sistema_calcme_venda_itens_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "sistema_calcme_vendas"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_custo_compras_por_item: {
        Row: {
          custo_total: number | null
          custo_unitario_medio: number | null
          pedido_numero: string | null
          producao_item_id: string | null
          produto_nome: string | null
          quantidade_comprada: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sistema_compras_itens_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "sistema_producao_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_compras_itens_producao_item_id_fkey"
            columns: ["producao_item_id"]
            isOneToOne: false
            referencedRelation: "vw_pcp"
            referencedColumns: ["producao_id"]
          },
        ]
      }
      vw_fora_de_casa: {
        Row: {
          alerta: string | null
          cliente: string | null
          data_entrega_item: string | null
          dias_fora: number | null
          enviado_em: string | null
          id: string | null
          imagem_catalogo_url: string | null
          mockup_url: string | null
          pedido: string | null
          previsao_retorno: string | null
          produto: string | null
          qtd_enviada: number | null
          quantidade: number | null
          tecnica: string | null
          terceirizada: string | null
          terceirizada_telefone: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_pcp: {
        Row: {
          arte_anexo_url: string | null
          artes_anexos: Json | null
          cliente: string | null
          coleta_solicitada_em: string | null
          coluna_pcp: string | null
          compra_confirmada_em: string | null
          data_entrega_item: string | null
          enviado_terceiro_em: string | null
          etapa_desde: string | null
          etiqueta_ok: boolean | null
          fornecedor_compra_id: string | null
          grupo_id: string | null
          horas_na_etapa: number | null
          imagem_catalogo_url: string | null
          item_aplicacoes: number | null
          item_criado_em: string | null
          item_nomes: Json | null
          item_observacao: string | null
          item_personalizacao: string | null
          item_posicao: number | null
          item_volumes: Json | null
          itens_enviados_pedido: number | null
          itens_expedicao_pedido: number | null
          local_producao: string | null
          medidas_ok: boolean | null
          mockup_url: string | null
          origem_estoque: string | null
          pagamento_cartao_conferido_em: string | null
          pagamento_nome: string | null
          pagamento_ok: boolean | null
          pedido_anexos: Json | null
          pedido_comprovante_pagamento_url: string | null
          pedido_cor: string | null
          pedido_criado_em: string | null
          pedido_data_despacho: string | null
          pedido_id: string | null
          pedido_numero: string | null
          pedido_observacoes: string | null
          pedido_pago_integral: boolean | null
          pedido_total: number | null
          pedido_vendedor_id: string | null
          pedido_vendedor_nome: string | null
          pedido_volumes: Json | null
          pedido_volumes_responsavel: string | null
          pix_recebido_integral_em: string | null
          previsao_retorno: string | null
          producao_anexo_em: string | null
          producao_anexo_tipo: string | null
          producao_anexo_url: string | null
          producao_id: string | null
          produto_nome: string | null
          qtd_enviada: number | null
          qtd_retornada: number | null
          quantidade: number | null
          status: string | null
          status_cor: string | null
          status_nome: string | null
          tags: string[] | null
          tecnica_id: string | null
          tecnica_nome: string | null
          terceirizada_id: string | null
          terceirizada_nome: string | null
          terceirizada_nome_livre: string | null
          terceirizada_telefone: string | null
          teste_anexo_url: string | null
          teste_enviado_em: string | null
          total_itens_pedido: number | null
          valor_unitario: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "fk_producao_itens_status"
            columns: ["status"]
            isOneToOne: false
            referencedRelation: "sistema_status"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "sistema_producao_itens_fornecedor_compra_id_fkey"
            columns: ["fornecedor_compra_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_tecnica_id_fkey"
            columns: ["tecnica_id"]
            isOneToOne: false
            referencedRelation: "sistema_tecnicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sistema_producao_itens_terceirizada_id_fkey"
            columns: ["terceirizada_id"]
            isOneToOne: false
            referencedRelation: "sistema_fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_pendentes_compra: {
        Row: {
          cliente: string | null
          created_at: string | null
          data_entrega_item: string | null
          fornecedor: string | null
          id: string | null
          pedido: string | null
          produto: string | null
          quantidade: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_search_products: {
        Args: {
          p_category_slug?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_status?: string
        }
        Returns: Json
      }
      admin_set_product_visibility: {
        Args: { p_hidden: boolean; p_product_id: string }
        Returns: undefined
      }
      calc_display_price: { Args: { p_preco_custo: number }; Returns: number }
      disparar_limpeza_amostras: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      disparar_sync_xbz: {
        Args: { p_so_se_falhou?: boolean }
        Returns: undefined
      }
      get_catalog_filter_colors: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_catalog_story_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_position: number
          image_url: string
          label: string
          slug: string
        }[]
      }
      get_category_colors: {
        Args: { p_category_slug: string }
        Returns: string[]
      }
      get_category_cost_distribution: {
        Args: { p_category_id: string }
        Returns: {
          bucket: string
          max_val: number
          min_val: number
          total: number
        }[]
      }
      get_category_product_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_id: string
          total: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      importar_caixa_master: { Args: { linhas: Json }; Returns: number }
      is_admin_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_gestor: { Args: { _user_id: string }; Returns: boolean }
      mockup_simulador_ranking: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      preco_base_exato: { Args: { p_custo: number }; Returns: number }
      preco_faixas_custom: {
        Args: { p_custo: number; p_tabela: Json }
        Returns: Json
      }
      preco_markup: { Args: { p_custo: number }; Returns: number }
      preco_to_num: { Args: { v: Json }; Returns: number }
      produtos_sem_custo: { Args: { p_resultado: Json }; Returns: Json }
      recalc_estoque_total: { Args: { p_id: string }; Returns: undefined }
      recalcular_popularidade: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      recalcular_produto_orcado: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_acesso_produto: {
        Args: { p_codigo_prefixo: string }
        Returns: undefined
      }
      registrar_despacho: { Args: { dados: Json }; Returns: number }
      search_products_by_category: {
        Args: {
          p_apenas_estoque?: boolean
          p_category_slug: string
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      search_products_by_category_interno: {
        Args: {
          p_apenas_estoque?: boolean
          p_category_slug: string
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      search_products_by_collection: {
        Args: {
          p_apenas_estoque?: boolean
          p_collection_slug: string
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      search_products_by_collection_interno: {
        Args: {
          p_apenas_estoque?: boolean
          p_collection_slug: string
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      search_products_global: {
        Args: {
          p_apenas_estoque?: boolean
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      search_products_global_interno: {
        Args: {
          p_apenas_estoque?: boolean
          p_cor?: string[]
          p_page?: number
          p_page_size?: number
          p_preco_max?: number
          p_preco_min?: number
          p_search?: string
          p_sort?: string
        }
        Returns: Json
      }
      sem_acento: { Args: { p: string }; Returns: string }
      set_variantes_por_prefixo: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sistema_chat_resumo: {
        Args: Record<PropertyKey, never>
        Returns: {
          mencionado: boolean
          nao_lidas: number
          producao_item_id: string
        }[]
      }
      sistema_contar_pedidos_por_coluna: {
        Args: Record<PropertyKey, never>
        Returns: {
          coluna_pcp: string
          total: number
        }[]
      }
      sistema_contar_pedidos_por_etapa: {
        Args: { p_vendedor_id?: string; p_vendedor_ids?: string[] }
        Returns: {
          coluna_pcp: string
          total: number
        }[]
      }
      sistema_cor_pedido: { Args: { p_numero: string }; Returns: string }
      sistema_dashboard_comercial: {
        Args: { p_fim?: string; p_inicio?: string }
        Returns: Json
      }
      sistema_dashboard_financeiro: {
        Args: { p_fim?: string; p_inicio?: string }
        Returns: Json
      }
      sistema_get_bootstrap: { Args: Record<PropertyKey, never>; Returns: Json }
      sistema_get_custom_product_variants: {
        Args: { p_parent_id: string }
        Returns: Json
      }
      sistema_get_orcamento: { Args: { p_id: string }; Returns: Json }
      sistema_get_product_group: { Args: { p_codigo: string }; Returns: Json }
      sistema_list_custom_products: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      sistema_list_orcamentos: {
        Args: {
          p_cliente?: string
          p_data_fim?: string
          p_data_inicio?: string
          p_limit?: number
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_status?: string
          p_vendedor_id?: string
          p_vendedor_ids?: string[]
        }
        Returns: Json
      }
      sistema_list_pedidos: {
        Args: {
          p_cliente?: string
          p_data_fim?: string
          p_data_inicio?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_status?: string
        }
        Returns: Json
      }
      sistema_listar_usuarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          nome: string
          papel: string
          pausado: boolean
          user_id: string
          vendedor_id: string
          vendedores_extras: string[]
        }[]
      }
      sistema_mencoes_pendentes: {
        Args: Record<PropertyKey, never>
        Returns: {
          mencionado_nome: string
          producao_item_id: string
        }[]
      }
      sistema_meu_perfil: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          nome: string
          papel: string
          user_id: string
          vendedor_id: string
        }[]
      }
      sistema_meus_vendedores: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      sistema_mudar_status_producao: {
        Args: {
          p_observacao?: string
          p_producao_id: string
          p_status: string
          p_vendedor_id?: string
        }
        Returns: {
          arte_aprovada_em: string | null
          coleta_solicitada_em: string | null
          compra_confirmada_em: string | null
          created_at: string
          data_entrega_item: string | null
          descricao_personalizacao: string | null
          enviado_terceiro_em: string | null
          etiqueta_ok: boolean
          fornecedor_compra_id: string | null
          grupo_id: string | null
          id: string
          item_id: string
          local_producao: string
          medidas_ok: boolean
          nota_fiscal_compra: string | null
          observacoes: string | null
          origem_estoque: string
          pagamento_cartao_conferido_em: string | null
          pagamento_ok: boolean
          pedido_id: string
          pix_recebido_integral_em: string | null
          previsao_retorno: string | null
          producao_anexo_em: string | null
          producao_anexo_tipo: string | null
          producao_anexo_url: string | null
          qtd_enviada: number | null
          qtd_retornada: number | null
          retornado_terceiro_em: string | null
          status: string
          tags: string[]
          tecnica_id: string | null
          terceirizada_id: string | null
          terceirizada_nome_livre: string | null
          teste_anexo_url: string | null
          teste_enviado_em: string | null
          updated_at: string
          volumes: Json | null
        }
        SetofOptions: {
          from: "*"
          to: "sistema_producao_itens"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sistema_next_orcamento_numero: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      sistema_next_pedido_numero: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      sistema_nomes_usuarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          nome: string
          user_id: string
        }[]
      }
      sistema_op_terceirizada_publica: {
        Args: { p_token: string }
        Returns: Json
      }
      sistema_orcamento_busca_texto: {
        Args: {
          p_cliente_snapshot: Json
          p_contato_email: string
          p_contato_nome: string
          p_contato_telefone: string
          p_itens: Json
          p_numero: string
        }
        Returns: string
      }
      sistema_pausar_usuario: {
        Args: { p_pausado: boolean; p_user_id: string }
        Returns: undefined
      }
      sistema_pcp_terceirizada: {
        Args: Record<PropertyKey, never>
        Returns: {
          aplicacoes: number
          coluna_pcp: string
          etapa_desde: string
          imagem_catalogo_url: string
          item_posicao: number
          item_total_pedido: number
          logo_dimensao_cm: number
          logo_dimensao_tipo: string
          logo_expira_em: string
          logo_link_id: string
          logo_url: string
          mockup_url: string
          nomes: Json
          observacao: string
          pedido_numero: string
          pedido_observacoes: string
          personalizacao: string
          producao_anexo_tipo: string
          producao_anexo_url: string
          producao_id: string
          produto_nome: string
          quantidade: number
          tags: string[]
          teste_anexo_url: string
          volumes: Json
        }[]
      }
      sistema_pedidos_ids_por_coluna: {
        Args: { p_coluna: string }
        Returns: string[]
      }
      sistema_remover_usuario: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      sistema_salvar_usuario: {
        Args: {
          p_email: string
          p_nome: string
          p_papel: Database["public"]["Enums"]["app_role"]
          p_vendedor_id?: string
          p_vendedores_extras?: string[]
        }
        Returns: string
      }
      sistema_search_products: {
        Args: {
          p_ordem?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
        }
        Returns: Json
      }
      sistema_sem_acento: { Args: { t: string }; Returns: string }
      sistema_set_status_item: {
        Args: { p_producao_id: string; p_status: string }
        Returns: Json
      }
      sistema_terceirizada_anexar_producao: {
        Args: { p_producao_id: string; p_tipos: string[]; p_urls: string[] }
        Returns: undefined
      }
      sistema_terceirizada_anexar_teste: {
        Args: { p_producao_id: string; p_tipos: string[]; p_urls: string[] }
        Returns: undefined
      }
      sistema_terceirizada_inserir_medidas: {
        Args: {
          p_altura: number
          p_comprimento: number
          p_largura: number
          p_peso: number
          p_producao_id: string
          p_responsavel: string
        }
        Returns: undefined
      }
      sistema_terceirizada_meu_perfil: {
        Args: Record<PropertyKey, never>
        Returns: {
          terceirizada_nome: string
          usuario: string
        }[]
      }
      sistema_venda_detalhe: { Args: { p_venda_id: string }; Returns: Json }
      sistema_vendas_conferencia: {
        Args: {
          p_busca?: string
          p_fim?: string
          p_inicio?: string
          p_limite?: number
          p_status?: string
        }
        Returns: Json
      }
      sistema_verificar_senha_exclusao: {
        Args: { p_senha: string }
        Returns: boolean
      }
      terceirizada_acessa_item: { Args: { p_item: string }; Returns: boolean }
      terceirizada_id_atual: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      trello_card_acesso: { Args: { p_card: string }; Returns: boolean }
      trello_dono: { Args: { p_board: string }; Returns: boolean }
      trello_listar_usuarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          nome: string
          user_id: string
        }[]
      }
      trello_nome_usuario: { Args: { p_user: string }; Returns: string }
      trello_processar_lembretes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      trello_storage_acesso: { Args: { p_name: string }; Returns: boolean }
      trello_tem_acesso: { Args: { p_board: string }; Returns: boolean }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "vendedor" | "producao" | "gerente"
      local_producao_tipo:
        | "interna"
        | "terceirizada"
        | "fornecedor_para_terceirizada"
      status_item_producao:
        | "aguardando_arte"
        | "aguardando_compra"
        | "fila_producao"
        | "em_producao"
        | "enviado_terceiro"
        | "retornou_terceiro"
        | "conferencia"
        | "pronto"
        | "expedido"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "vendedor", "producao", "gerente"],
      local_producao_tipo: [
        "interna",
        "terceirizada",
        "fornecedor_para_terceirizada",
      ],
      status_item_producao: [
        "aguardando_arte",
        "aguardando_compra",
        "fila_producao",
        "em_producao",
        "enviado_terceiro",
        "retornou_terceiro",
        "conferencia",
        "pronto",
        "expedido",
      ],
    },
  },
} as const
